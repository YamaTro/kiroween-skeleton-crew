import {
  EdgeSpec,
  NodeSpec,
  NodeState,
  Scenario,
  ScenarioValidationError,
} from '../contracts/types.js';

export interface Edge {
  from: string;
  to: string;
  coupling: number;
  delayTicks: number;
  /** Stable id used for deterministic ordering. */
  id: string;
}

export interface ValidatedGraph {
  nodes: ReadonlyMap<string, NodeSpec>;
  /** Sorted by id — never rely on Map/Set iteration order for outcomes. */
  edges: readonly Edge[];
  /** nodeId -> outgoing edge ids, sorted. */
  outEdges: ReadonlyMap<string, readonly string[]>;
  /** nodeId -> incoming edges, sorted by edge id. */
  inEdges: ReadonlyMap<string, readonly Edge[]>;
  /** group id -> member node ids, sorted. */
  groups: ReadonlyMap<string, readonly string[]>;
  redundancyFailoverFactor: number;
  couplingJitter: number;
}

const INITIAL_STATES: ReadonlySet<NodeState> = new Set([
  'healthy',
  'degraded',
  'failed',
]);

export function buildGraph(scenario: Scenario): ValidatedGraph {
  if (!scenario.id || scenario.id.trim() === '') {
    throw new ScenarioValidationError('empty-scenario-id', 'scenario.id must be a non-empty string');
  }

  const failover = scenario.redundancyFailoverFactor ?? 0.6;
  if (!Number.isFinite(failover) || failover < 0 || failover > 1) {
    throw new ScenarioValidationError(
      'invalid-redundancy-failover',
      `redundancyFailoverFactor must be in [0, 1], got ${failover}`,
    );
  }
  const jitter = scenario.couplingJitter ?? 0;
  if (!Number.isFinite(jitter) || jitter < 0 || jitter >= 1) {
    throw new ScenarioValidationError(
      'invalid-coupling-jitter',
      `couplingJitter must be in [0, 1), got ${jitter}`,
    );
  }

  const nodes = new Map<string, NodeSpec>();
  for (const node of scenario.nodes) {
    if (!node.id || typeof node.id !== 'string') {
      throw new ScenarioValidationError('invalid-node-id', `node id must be a non-empty string, got ${JSON.stringify(node.id)}`);
    }
    if (nodes.has(node.id)) {
      throw new ScenarioValidationError('duplicate-node-id', `node '${node.id}' declared more than once`);
    }
    if (!Number.isFinite(node.criticality) || node.criticality < 0) {
      throw new ScenarioValidationError('invalid-criticality', `node '${node.id}' criticality must be >= 0, got ${node.criticality}`);
    }
    const d = node.degradeThreshold;
    const f = node.failThreshold;
    for (const [name, value] of [['degradeThreshold', d], ['failThreshold', f]] as const) {
      if (!Number.isFinite(value) || value < 0 || value > 1) {
        throw new ScenarioValidationError('invalid-thresholds', `node '${node.id}' ${name} must be in [0, 1], got ${value}`);
      }
    }
    if (f > d) {
      throw new ScenarioValidationError(
        'invalid-thresholds',
        `node '${node.id}' failThreshold (${f}) must be <= degradeThreshold (${d})`,
      );
    }
    if (node.initialState !== undefined && !INITIAL_STATES.has(node.initialState)) {
      throw new ScenarioValidationError('invalid-thresholds', `node '${node.id}' initialState must be a NodeState, got ${JSON.stringify(node.initialState)}`);
    }
    nodes.set(node.id, node);
  }

  const edgeIds = new Set<string>();
  const edges: Edge[] = [];
  for (const e of scenario.edges) {
    if (!nodes.has(e.from)) {
      throw new ScenarioValidationError('unknown-edge-endpoint', `edge '${e.from}' -> '${e.to}' references unknown node '${e.from}'`);
    }
    if (!nodes.has(e.to)) {
      throw new ScenarioValidationError('unknown-edge-endpoint', `edge '${e.from}' -> '${e.to}' references unknown node '${e.to}'`);
    }
    if (!Number.isFinite(e.coupling) || e.coupling < 0 || e.coupling > 1) {
      throw new ScenarioValidationError('invalid-coupling', `edge '${e.from}' -> '${e.to}' coupling must be in [0, 1], got ${e.coupling}`);
    }
    if (!Number.isInteger(e.delayTicks) || e.delayTicks < 0) {
      throw new ScenarioValidationError('invalid-delay', `edge '${e.from}' -> '${e.to}' delayTicks must be an integer >= 0, got ${e.delayTicks}`);
    }
    const id = `${e.from}->${e.to}`;
    if (edgeIds.has(id)) {
      throw new ScenarioValidationError('duplicate-edge', `edge '${id}' declared more than once`);
    }
    edgeIds.add(id);
    edges.push({ from: e.from, to: e.to, coupling: e.coupling, delayTicks: e.delayTicks, id });
  }

  edges.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const outIds = new Map<string, string[]>();
  const inEs = new Map<string, Edge[]>();
  for (const id of nodes.keys()) {
    outIds.set(id, []);
    inEs.set(id, []);
  }
  for (const edge of edges) {
    outIds.get(edge.from)!.push(edge.id);
    inEs.get(edge.to)!.push(edge);
  }

  const groups = new Map<string, string[]>();
  for (const node of scenario.nodes) {
    if (node.redundancyGroup === undefined) continue;
    const members = groups.get(node.redundancyGroup) ?? [];
    members.push(node.id);
    groups.set(node.redundancyGroup, members);
  }
  for (const [g, members] of groups) {
    members.sort();
    groups.set(g, members);
  }

  return {
    nodes,
    edges,
    outEdges: outIds,
    inEdges: inEs,
    groups,
    redundancyFailoverFactor: failover,
    couplingJitter: jitter,
  };
}

export function edgeById(graph: ValidatedGraph, id: string): Edge | undefined {
  return graph.edges.find((e) => e.id === id);
}
