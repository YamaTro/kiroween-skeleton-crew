import { describe, expect, it } from 'vitest';
import {
  CONTRACT_VERSION,
  ScenarioValidationError,
  createSimulator,
  type EdgeSpec,
  type Injection,
  type NodeSpec,
  type Scenario,
  type SimEvent,
  type Snapshot,
  type Scores,
  type Simulator,
} from '@skeleton/core';

/**
 * Cascade's contract test — the Contract Drift Guard target
 * (`.kiro/hooks/contract-drift-guard.md`). It pins the surface of
 * `@skeleton/core` that this app actually consumes: the contracts module
 * plus the `createSimulator` factory. If an exported contract type changes
 * shape, this file fails loudly and the change must bump CONTRACT_VERSION
 * and update both apps' contract tests.
 */

const BASE_NODES: NodeSpec[] = [
  { id: 'svc', label: 'Service', criticality: 2, degradeThreshold: 0.6, failThreshold: 0.4 },
  {
    id: 'dep',
    label: 'Dependency',
    criticality: 3,
    degradeThreshold: 0.6,
    failThreshold: 0.4,
  },
];
const BASE_EDGES: EdgeSpec[] = [{ from: 'dep', to: 'svc', coupling: 0.9, delayTicks: 1 }];
const BASE_SCENARIO: Scenario = { id: 'contract-fixture', nodes: BASE_NODES, edges: BASE_EDGES };
const BASE_SEED = 90210;

function buildSim(injections: readonly Injection[] = []): Simulator {
  const sim = createSimulator(BASE_SCENARIO, BASE_SEED, injections);
  sim.runUntilSettled();
  return sim;
}

describe('@skeleton/core contract (drift guard)', () => {
  it('pins the consumed CONTRACT_VERSION', () => {
    expect(CONTRACT_VERSION).toBe(1);
  });

  it('exposes the factory with the contract-shaped Simulator surface', () => {
    const sim = buildSim();
    for (const member of [
      'currentTick',
      'step',
      'run',
      'runUntilSettled',
      'inject',
      'snapshotAt',
      'eventLog',
      'serializeLog',
      'scores',
      'reset',
    ] as const) {
      expect(typeof (sim as unknown as Record<string, unknown>)[member]).toBe('function');
    }
  });

  it('Scenario shape: nodes, edges, and the documented optionals', () => {
    const scenario: Scenario = {
      id: 'shape-check',
      nodes: BASE_NODES,
      edges: BASE_EDGES,
      redundancyFailoverFactor: 0.6,
      couplingJitter: 0,
    };
    expect(scenario.nodes[0]!.id).toBe('svc');
    expect(scenario.edges[0]!.coupling).toBe(0.9);
    expect(scenario.nodes[1]!.redundancyGroup).toBeUndefined();
  });

  it('Injection union: node fail / node degrade / edge sever, optional atTick', () => {
    const injections: Injection[] = [
      { kind: 'fail-node', nodeId: 'dep' },
      { kind: 'degrade-node', nodeId: 'dep', atTick: 2 },
      { kind: 'sever-edge', from: 'dep', to: 'svc', atTick: 3 },
    ];
    for (const inj of injections) {
      expect(['fail-node', 'degrade-node', 'sever-edge']).toContain(inj.kind);
    }
    const sim = buildSim(injections.slice(0, 1));
    expect(sim.scores().blastRadiusCount).toBeGreaterThan(0);
  });

  it('SimEvent/Snapshot/Scores shapes from a real run', () => {
    const sim = buildSim([{ kind: 'fail-node', nodeId: 'dep', atTick: 0 }]);
    const log: readonly SimEvent[] = sim.eventLog();
    expect(log.length).toBeGreaterThan(0);
    for (const event of log) {
      expect(['node-transition', 'edge-severed']).toContain(event.kind);
      expect(typeof event.tick).toBe('number');
      expect(typeof event.cause).toBe('string');
    }
    const snapshot: Snapshot = sim.snapshotAt(sim.currentTick());
    expect(snapshot.nodeStates['dep']).toBe('failed');
    const scores: Scores = sim.scores();
    expect(Object.keys(scores).sort()).toEqual([
      'blastRadiusCount',
      'blastRadiusWeighted',
      'cascadeDepth',
      'firstSecondaryFailureTick',
      'resilience',
    ]);
  });

  it('ScenarioValidationError is a typed, exported error', () => {
    expect(() =>
      createSimulator({ ...BASE_SCENARIO, edges: [...BASE_EDGES, { from: 'nope', to: 'svc', coupling: 0.5, delayTicks: 0 }] }, BASE_SEED),
    ).toThrowError(ScenarioValidationError);
  });

  it('determinism holds through the consumed surface', () => {
    const injections: Injection[] = [{ kind: 'fail-node', nodeId: 'dep', atTick: 0 }];
    const a = buildSim(injections);
    const b = buildSim(injections);
    expect(a.serializeLog()).toBe(b.serializeLog());
  });
});
