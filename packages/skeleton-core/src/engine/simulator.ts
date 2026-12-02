import {
  InjectResult,
  Injection,
  NodeState,
  Scenario,
  ScenarioValidationError,
  SimEvent,
  Simulator,
  Snapshot,
  Scores,
} from '../contracts/types.js';
import { buildGraph, ValidatedGraph } from './graph.js';
import { computeScores } from './scoring.js';
import { mulberry32, Rng } from './prng.js';

/**
 * Deterministic tick simulator.
 *
 * - Event-sourced: the log is authoritative; snapshots are folds over it.
 * - Delay queue: a state transition on node A schedules one arrival per
 *   outgoing edge A->B at tick T + max(1, delayTicks). All queue and
 *   iteration orders that affect results are sorted explicitly (edge id,
 *   injection order), never Map/Set iteration order.
 * - Threshold model: a node degrades when its healthy-dependency ratio
 *   drops below degradeThreshold and fails below failThreshold. States are
 *   monotonic downward (healthy -> degraded -> failed).
 * - Redundancy failover: while a failed dependency's redundancy group still
 *   has a healthy member, the coupling of its outgoing edges is reduced by
 *   the scenario's failover factor.
 * - Jitter (opt-in): each scheduled arrival samples a coupling factor from
 *   the seeded PRNG, drawn in sorted edge-id order.
 */

const HEALTH_FACTOR: Record<NodeState, number> = {
  healthy: 1,
  degraded: 0.5,
  failed: 0,
};

interface Arrival {
  edgeId: string;
  atTick: number;
  /** PRNG coupling factor in (1 - jitter, 1], 1 when jitter is disabled. */
  jitterFactor: number;
}

interface ScheduledInjection {
  injection: Injection;
  atTick: number;
  order: number;
}

function effectiveDelay(delayTicks: number): number {
  return Math.max(1, delayTicks);
}

class SimulatorImpl implements Simulator {
  private readonly graph: ValidatedGraph;
  private readonly seed: number;
  private readonly factoryInjections: readonly Injection[];
  private rng!: Rng;
  private tick = 0;
  private states!: Map<string, NodeState>;
  private readonly severed = new Set<string>();
  private log: SimEvent[] = [];
  private arrivals: Arrival[] = [];
  private scheduledInjections: ScheduledInjection[] = [];
  private injectionOrder = 0;

  constructor(scenario: Scenario, seed: number, injections: readonly Injection[]) {
    this.graph = buildGraph(scenario);
    this.seed = seed >>> 0;
    this.factoryInjections = [...injections];
    this.init();
    // Validate every injection target up front so a bad scenario fails fast.
    for (const inj of this.factoryInjections) this.validateInjection(inj);
  }

  private init(): void {
    this.rng = mulberry32(this.seed);
    this.tick = 0;
    this.states = new Map();
    this.severed.clear();
    this.log = [];
    this.arrivals = [];
    this.scheduledInjections = [];
    this.injectionOrder = 0;

    const sortedNodes = [...this.graph.nodes.keys()].sort();
    for (const id of sortedNodes) {
      const spec = this.graph.nodes.get(id)!;
      this.states.set(id, spec.initialState ?? 'healthy');
    }
    // Initial non-healthy states propagate like any other transition.
    for (const id of sortedNodes) {
      if (this.states.get(id) === 'healthy') continue;
      this.scheduleOutgoing(id);
    }
    // Factory injections with atTick 0 apply at construction.
    for (const inj of this.factoryInjections) {
      const at = inj.atTick ?? 0;
      if (at <= 0) {
        this.applyInjection(inj);
      } else {
        this.scheduledInjections.push({ injection: inj, atTick: at, order: this.injectionOrder++ });
      }
    }
  }

  private validateInjection(inj: Injection): void {
    if (inj.kind === 'sever-edge') {
      if (!this.graph.nodes.has(inj.from) || !this.graph.nodes.has(inj.to)) {
        throw new ScenarioValidationError(
          'unknown-injection-target',
          `sever-edge references unknown endpoint '${inj.from}' -> '${inj.to}'`,
        );
      }
      if (!this.graph.edges.some((e) => e.from === inj.from && e.to === inj.to)) {
        throw new ScenarioValidationError(
          'unknown-injection-target',
          `sever-edge references unknown edge '${inj.from}' -> '${inj.to}'`,
        );
      }
    } else if (!this.graph.nodes.has(inj.nodeId)) {
      throw new ScenarioValidationError(
        'unknown-injection-target',
        `${inj.kind} references unknown node '${inj.nodeId}'`,
      );
    }
  }

  currentTick(): number {
    return this.tick;
  }

  run(n: number): SimEvent[] {
    const events: SimEvent[] = [];
    for (let i = 0; i < n; i++) events.push(...this.step());
    return events;
  }

  runUntilSettled(maxTicks = 1000): SimEvent[] {
    const events: SimEvent[] = [];
    let guard = 0;
    while (
      (this.arrivals.length > 0 || this.scheduledInjections.length > 0) &&
      guard < maxTicks
    ) {
      events.push(...this.step());
      guard++;
    }
    return events;
  }

  step(): SimEvent[] {
    const events: SimEvent[] = [];
    this.tick += 1;
    const t = this.tick;

    // 1. Scheduled injections due at this tick, in scheduling order.
    const due = this.scheduledInjections.filter((s) => s.atTick === t);
    if (due.length > 0) {
      this.scheduledInjections = this.scheduledInjections.filter((s) => s.atTick !== t);
      due.sort((a, b) => a.order - b.order);
      for (const s of due) events.push(...this.applyInjection(s.injection));
    }

    // 2. Arrivals due at this tick, sorted by edge id (deterministic order).
    const arrivals = this.arrivals.filter((a) => a.atTick === t);
    if (arrivals.length > 0) {
      this.arrivals = this.arrivals.filter((a) => a.atTick !== t);
      arrivals.sort((a, b) => (a.edgeId < b.edgeId ? -1 : a.edgeId > b.edgeId ? 1 : 0));
      for (const arrival of arrivals) {
        events.push(...this.applyArrival(arrival));
      }
    }

    return events;
  }

  inject(injection: Injection): InjectResult {
    this.validateInjection(injection);
    const atTick = injection.atTick;
    if (atTick !== undefined && atTick > this.tick) {
      const before = this.log.length;
      this.scheduledInjections.push({
        injection,
        atTick,
        order: this.injectionOrder++,
      });
      return { applied: true, tick: atTick };
    }
    const events = this.applyInjection(injection);
    return { applied: events.length > 0, tick: this.tick };
  }

  snapshotAt(tick: number): Snapshot {
    if (!Number.isInteger(tick) || tick < 0 || tick > this.tick) {
      throw new Error(
        `snapshotAt: tick must be an integer in [0, ${this.tick}], got ${tick}`,
      );
    }
    const nodeStates: Record<string, NodeState> = {};
    const sortedNodes = [...this.graph.nodes.keys()].sort();
    for (const id of sortedNodes) {
      nodeStates[id] = this.graph.nodes.get(id)!.initialState ?? 'healthy';
    }
    const severedEdges: { from: string; to: string }[] = [];
    for (const ev of this.log) {
      if (ev.tick > tick) break;
      if (ev.kind === 'node-transition') {
        nodeStates[ev.nodeId] = ev.to;
      } else {
        severedEdges.push({ from: ev.from, to: ev.to });
      }
    }
    return { tick, nodeStates, severedEdges };
  }

  eventLog(): readonly SimEvent[] {
    return this.log;
  }

  serializeLog(): string {
    const canonical = this.log.map((ev) =>
      ev.kind === 'node-transition'
        ? {
            kind: 'node-transition',
            tick: ev.tick,
            nodeId: ev.nodeId,
            from: ev.from,
            to: ev.to,
            cause: ev.cause,
          }
        : { kind: 'edge-severed', tick: ev.tick, from: ev.from, to: ev.to, cause: ev.cause },
    );
    return JSON.stringify(canonical);
  }

  scores(): Scores {
    return computeScores(this.log, this.graph);
  }

  reset(): void {
    this.init();
  }

  // ---- internals ----------------------------------------------------------

  /** Healthy-dependency ratio of a node over its unsevered incoming edges. */
  private healthyRatio(nodeId: string, jitterEdge?: { edgeId: string; factor: number }): number {
    const inEdges = this.graph.inEdges.get(nodeId) ?? [];
    let num = 0;
    let den = 0;
    for (const edge of inEdges) {
      if (this.severed.has(edge.id)) continue;
      const depState = this.states.get(edge.from)!;
      let coupling = edge.coupling;
      if (jitterEdge !== undefined && jitterEdge.edgeId === edge.id) {
        coupling *= jitterEdge.factor;
      }
      if (depState !== 'healthy') {
        coupling *= this.failoverFactorFor(edge.from, depState);
      }
      den += coupling;
      num += coupling * HEALTH_FACTOR[depState];
    }
    return den === 0 ? 1 : num / den;
  }

  /** Failover reduction applied to a dependency whose group has healthy members. */
  private failoverFactorFor(depId: string, depState: NodeState): number {
    const group = this.graph.nodes.get(depId)!.redundancyGroup;
    if (group === undefined) return 1;
    const members = this.graph.groups.get(group) ?? [];
    const healthySibling = members.some(
      (m) => m !== depId && this.states.get(m) === 'healthy',
    );
    if (!healthySibling) return 1;
    return 1 - this.graph.redundancyFailoverFactor;
  }

  /** Worst unsevered incoming dependency (max coupling, tie-break by id). */
  private worstDependency(nodeId: string): { edgeId: string; depId: string; state: NodeState } | null {
    const inEdges = this.graph.inEdges.get(nodeId) ?? [];
    let worst: { edgeId: string; depId: string; state: NodeState; key: string } | null = null;
    for (const edge of inEdges) {
      if (this.severed.has(edge.id)) continue;
      const depState = this.states.get(edge.from)!;
      if (depState === 'healthy') continue;
      const key = `${edge.coupling.toFixed(6)}|${edge.id}`;
      if (worst === null || key > worst.key) {
        worst = { edgeId: edge.id, depId: edge.from, state: depState, key };
      }
    }
    return worst;
  }

  /** Apply an arrival: re-evaluate the dependent against its thresholds. */
  private applyArrival(arrival: Arrival): SimEvent[] {
    const edge = this.graph.edges.find((e) => e.id === arrival.edgeId)!;
    return this.evaluate(edge.to, { edgeId: arrival.edgeId, factor: arrival.jitterFactor });
  }

  /** Threshold evaluation and (possible) transition of one node. */
  private evaluate(
    nodeId: string,
    jitterEdge?: { edgeId: string; factor: number },
  ): SimEvent[] {
    const state = this.states.get(nodeId)!;
    if (state === 'failed') return [];
    const spec = this.graph.nodes.get(nodeId)!;
    const ratio = this.healthyRatio(nodeId, jitterEdge);
    const ratioText = ratio.toFixed(4);

    let to: NodeState | null = null;
    if (ratio < spec.failThreshold) {
      to = 'failed';
    } else if (state === 'healthy' && ratio < spec.degradeThreshold) {
      to = 'degraded';
    }
    if (to === null) return [];

    const worst = this.worstDependency(nodeId);
    const dep = worst ? this.graph.nodes.get(worst.depId)! : null;
    const cause =
      worst === null || dep === null
        ? `unknown stress`
        : `${dep.label || worst.depId} ${worst.state} via edge ${worst.edgeId} (healthy ratio ${ratioText} < ${
            to === 'failed' ? spec.failThreshold : spec.degradeThreshold
          })`;

    return this.transition(nodeId, state, to, cause);
  }

  /** Write a transition to the log and schedule downstream arrivals. */
  private transition(nodeId: string, from: NodeState, to: NodeState, cause: string): SimEvent[] {
    this.states.set(nodeId, to);
    const event: SimEvent = {
      kind: 'node-transition',
      tick: this.tick,
      nodeId,
      from,
      to,
      cause,
    };
    this.log.push(event);
    this.scheduleOutgoing(nodeId);
    return [event];
  }

  /** Queue an arrival on every unsevered outgoing edge, sorted by edge id. */
  private scheduleOutgoing(nodeId: string): void {
    const outIds = [...(this.graph.outEdges.get(nodeId) ?? [])].sort();
    for (const edgeId of outIds) {
      if (this.severed.has(edgeId)) continue;
      const edge = this.graph.edges.find((e) => e.id === edgeId)!;
      const factor =
        this.graph.couplingJitter > 0
          ? 1 - this.graph.couplingJitter * this.rng.next()
          : 1;
      this.arrivals.push({
        edgeId,
        atTick: this.tick + effectiveDelay(edge.delayTicks),
        jitterFactor: factor,
      });
    }
  }

  private applyInjection(inj: Injection): SimEvent[] {
    const events: SimEvent[] = [];
    if (inj.kind === 'sever-edge') {
      const edgeId = `${inj.from}->${inj.to}`;
      if (this.severed.has(edgeId)) return events;
      this.severed.add(edgeId);
      // Cancel queued arrivals for the severed edge: the protection is the
      // whole point of the sever.
      this.arrivals = this.arrivals.filter((a) => a.edgeId !== edgeId);
      const event: SimEvent = {
        kind: 'edge-severed',
        tick: this.tick,
        from: inj.from,
        to: inj.to,
        cause: `injection: sever-edge ${edgeId}`,
      };
      this.log.push(event);
      events.push(event);
      return events;
    }

    const state = this.states.get(inj.nodeId)!;
    const spec = this.graph.nodes.get(inj.nodeId)!;
    const cause = `injection: ${inj.kind} '${inj.nodeId}'`;
    if (inj.kind === 'fail-node') {
      if (state !== 'failed') {
        events.push(...this.transition(inj.nodeId, state, 'failed', cause));
      }
    } else if (inj.kind === 'degrade-node') {
      if (state === 'healthy') {
        events.push(...this.transition(inj.nodeId, state, 'degraded', cause));
      } else if (state === 'failed') {
        // A failed node cannot degrade; record nothing.
      }
    }
    void spec;
    return events;
  }
}

export function createSimulator(
  scenario: Scenario,
  seed: number,
  injections: readonly Injection[] = [],
): Simulator {
  return new SimulatorImpl(scenario, seed, injections);
}
