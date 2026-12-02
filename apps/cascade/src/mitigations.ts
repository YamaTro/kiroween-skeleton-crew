import type { Scenario } from '@skeleton/core';
/**
 * Cascade's mitigations — pure `Scenario -> Scenario` transforms (spec 03
 * design decision 2). A mitigation never runs the simulation; it only
 * edits scenario data. The before/after comparison is then just two
 * deterministic runs of the same seed, which the core's determinism
 * guarantees.
 *
 * Targets are derived deterministically from the scenario (sorted
 * collections, explicit tie-breaks), so a mitigation always edits the
 * same thing for the same scenario.
 */

export type MitigationId = 'add-replica' | 'circuit-breaker' | 'bulkhead';

export interface MitigationDefinition {
  id: MitigationId;
  label: string;
  description: string;
  /** Pure scenario transform. */
  apply(scenario: Scenario): Scenario;
}

/** Highest single-node criticality inside a redundancy tier. */
function tierCriticality(scenario: Scenario, group: string): number {
  return Math.max(
    ...scenario.nodes
      .filter((n) => n.redundancyGroup === group)
      .map((n) => n.criticality),
  );
}

/**
 * The most critical redundancy tier — ranked by its most critical member
 * (tie: lexicographically smallest group id), so a standby lands where
 * the biggest single point of failure lives.
 */
function criticalTier(scenario: Scenario): string | null {
  const groups = [...new Set(scenario.nodes.map((n) => n.redundancyGroup ?? ''))]
    .filter((g) => g !== '')
    .sort();
  let best: string | null = null;
  let bestCrit = -1;
  for (const group of groups) {
    const crit = tierCriticality(scenario, group);
    if (crit > bestCrit) {
      best = group;
      bestCrit = crit;
    }
  }
  return best;
}

/** The most critical node that has incoming edges (tie: lowest id). */
function mostCriticalDependent(scenario: Scenario): string | null {
  const hasIncoming = new Set(scenario.edges.map((e) => e.to));
  let best: string | null = null;
  let bestCrit = -1;
  for (const node of [...scenario.nodes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!hasIncoming.has(node.id)) continue;
    if (node.criticality > bestCrit) {
      best = node.id;
      bestCrit = node.criticality;
    }
  }
  return best;
}

/**
 * Redundancy: add a standby member to the most critical tier. The standby
 * joins the tier's redundancy group and mirrors the tier's dependents, so
 * the group keeps a healthy member through a wider set of failures.
 */
function addReplica(scenario: Scenario): Scenario {
  const group = criticalTier(scenario);
  if (group === null) return scenario;
  const members = scenario.nodes
    .filter((n) => n.redundancyGroup === group)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const anchor = members[0];
  if (anchor === undefined) return scenario;
  const standbyId = `${anchor.id}-standby`;
  if (scenario.nodes.some((n) => n.id === standbyId)) return scenario;

  const standby = {
    id: standbyId,
    label: `${anchor.label.replace(/\s*\(AZ [A-Z]\)\s*$/, '')} (standby)`,
    criticality: 1,
    redundancyGroup: group,
    degradeThreshold: anchor.degradeThreshold,
    failThreshold: anchor.failThreshold,
  };
  // Mirror the anchor's outgoing dependencies onto the standby.
  const mirrored = scenario.edges
    .filter((e) => e.from === anchor.id)
    .map((e) => ({ ...e, from: standbyId }));
  return {
    ...scenario,
    nodes: [...scenario.nodes, standby],
    edges: [...scenario.edges, ...mirrored],
  };
}

/**
 * Circuit breaker: cut the coupling of the hottest edge into the most
 * critical dependent, so stress arriving along it carries less weight.
 */
function circuitBreaker(scenario: Scenario): Scenario {
  const target = mostCriticalDependent(scenario);
  if (target === null) return scenario;
  const candidates = scenario.edges
    .filter((e) => e.to === target)
    .sort((a, b) =>
      a.coupling === b.coupling ? (a.from < b.from ? -1 : 1) : b.coupling - a.coupling,
    );
  const hottest = candidates[0];
  if (hottest === undefined || hottest.coupling <= 0.15) return scenario;
  return {
    ...scenario,
    edges: scenario.edges.map((e) =>
      e.from === hottest.from && e.to === hottest.to
        ? { ...e, coupling: Number((hottest.coupling * 0.3).toFixed(4)) }
        : e,
    ),
  };
}

/**
 * Bulkhead: raise the failure tolerance of the most critical dependent by
 * lowering its degrade/fail thresholds (a node degrades only when its
 * healthy-dependency ratio drops *below* the threshold, so lower thresholds
 * mean more tolerance of upstream stress).
 */
function bulkhead(scenario: Scenario): Scenario {
  const target = mostCriticalDependent(scenario);
  if (target === null) return scenario;
  return {
    ...scenario,
    nodes: scenario.nodes.map((n) => {
      if (n.id !== target) return n;
      const degradeThreshold = Number(Math.max(0.15, n.degradeThreshold - 0.25).toFixed(4));
      const failThreshold = Number(
        Math.max(0.05, Math.min(n.failThreshold - 0.2, degradeThreshold - 0.1)).toFixed(4),
      );
      return { ...n, degradeThreshold, failThreshold };
    }),
  };
}

export const MITIGATIONS: readonly MitigationDefinition[] = [
  {
    id: 'add-replica',
    label: 'Add Redundancy Member',
    description: 'A standby joins the most critical multi-AZ tier and mirrors its dependents.',
    apply: addReplica,
  },
  {
    id: 'circuit-breaker',
    label: 'Circuit Breaker',
    description: 'Coupling on the hottest edge into the most critical dependent is cut by 70%.',
    apply: circuitBreaker,
  },
  {
    id: 'bulkhead',
    label: 'Bulkhead',
    description: 'The most critical dependent tolerates a much worse healthy-dependency ratio.',
    apply: bulkhead,
  },
];

export function mitigationById(id: MitigationId): MitigationDefinition {
  const found = MITIGATIONS.find((m) => m.id === id);
  if (found === undefined) {
    throw new Error(`mitigation: unknown mitigation id '${id}'`);
  }
  return found;
}

/** Apply the active mitigations in canonical order. Pure. */
export function applyMitigations(
  scenario: Scenario,
  activeIds: readonly MitigationId[],
): Scenario {
  let result = scenario;
  for (const mitigation of MITIGATIONS) {
    if (activeIds.includes(mitigation.id)) {
      result = mitigation.apply(result);
    }
  }
  return result;
}
