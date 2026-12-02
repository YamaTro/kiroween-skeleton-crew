import { createSimulator, type Scenario, type Simulator } from '@skeleton/core';

/**
 * Fixed core fixture for the contract-UI tests. Deterministic: the same
 * scenario + seed + injection always yields the same log, so expected
 * ticks below are stable.
 */
export const FIXTURE_SCENARIO: Scenario = {
  id: 'fixture-cascade',
  nodes: [
    { id: 'db', label: 'Primary database', criticality: 3, degradeThreshold: 0.6, failThreshold: 0.4 },
    { id: 'audit', label: 'Audit log', criticality: 1, degradeThreshold: 0.6, failThreshold: 0.3 },
    { id: 'api', label: 'Public API', criticality: 2, degradeThreshold: 0.6, failThreshold: 0.4 },
    { id: 'billing', label: 'Billing service', criticality: 2, degradeThreshold: 0.6, failThreshold: 0.4 },
    { id: 'web', label: 'Web frontend', criticality: 1, degradeThreshold: 0.6, failThreshold: 0.4 },
    { id: 'cache', label: 'Cache layer', criticality: 1, degradeThreshold: 0.6, failThreshold: 0.4 },
    { id: 'report', label: 'Report generator', criticality: 1, degradeThreshold: 0.6, failThreshold: 0.3 },
  ],
  edges: [
    { from: 'db', to: 'api', coupling: 1, delayTicks: 1 },
    { from: 'db', to: 'cache', coupling: 1, delayTicks: 3 },
    { from: 'api', to: 'billing', coupling: 1, delayTicks: 1 },
    { from: 'api', to: 'web', coupling: 1, delayTicks: 2 },
    { from: 'api', to: 'report', coupling: 1, delayTicks: 1 },
    { from: 'audit', to: 'report', coupling: 1, delayTicks: 1 },
  ],
};

export const FIXTURE_SEED = 42;

export const FIXTURE_INJECTION = { kind: 'fail-node' as const, nodeId: 'db' };

/** A settled run of the fixture with the primary injection. */
export function fixtureSimulator(): Simulator {
  const sim = createSimulator(FIXTURE_SCENARIO, FIXTURE_SEED, [FIXTURE_INJECTION]);
  sim.runUntilSettled();
  return sim;
}

export const FIXTURE_NODE_LABELS = new Map(
  FIXTURE_SCENARIO.nodes.map((n) => [n.id, n.label]),
);
