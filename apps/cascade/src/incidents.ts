import type { Injection, Scenario } from '@skeleton/core';

/**
 * Cascade's incidents — one-click real-world failure shapes, expressed as
 * named lists of core injections (spec 03 design decision 1: incidents are
 * data, not code paths). Every derivation below is a pure function of the
 * scenario, deterministic in collection order and tie-breaks, so the same
 * incident always produces the same scheduled injections.
 *
 * Scheduled injections (with `atTick`) expand the incident across the
 * timeline; immediate ones are applied at the current displayed tick. The
 * shapes follow the `ImmediateInjection` / `ScheduledInjection` split the
 * UI's `useSimulation` hook consumes.
 */

export type IncidentId = 'retry-storm' | 'az-failure' | 'db-failover-loop';

export interface IncidentDefinition {
  id: IncidentId;
  label: string;
  /** What the trainee should recognize about this incident shape. */
  summary: string;
  /**
   * Pure derivation of the incident's injections from the target scenario.
   * All injections are scheduled at fixed ticks so a run is reproducible.
   */
  buildInjections(scenario: Scenario): readonly Injection[];
}

/** Redundancy groups of the scenario, keyed by group id, members sorted. */
function redundancyGroups(scenario: Scenario): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const node of scenario.nodes) {
    if (node.redundancyGroup === undefined) continue;
    const members = groups.get(node.redundancyGroup) ?? [];
    members.push(node.id);
    groups.set(node.redundancyGroup, members);
  }
  for (const members of groups.values()) members.sort();
  return groups;
}

/**
 * The edge-heavy gateway: the node with the most outgoing dependency edges
 * among nodes that themselves depend on something (a service, not a root
 * datastore). Ties: most incoming edges, then lowest id.
 */
function gatewayNodeId(scenario: Scenario): string {
  const inCount = new Map<string, number>();
  const outCount = new Map<string, number>();
  for (const node of scenario.nodes) {
    inCount.set(node.id, 0);
    outCount.set(node.id, 0);
  }
  for (const edge of scenario.edges) {
    inCount.set(edge.to, (inCount.get(edge.to) ?? 0) + 1);
    outCount.set(edge.from, (outCount.get(edge.from) ?? 0) + 1);
  }
  let best: { id: string; out: number; in: number } | null = null;
  for (const node of [...scenario.nodes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const inc = inCount.get(node.id) ?? 0;
    if (inc === 0) continue; // root dependencies are not gateways
    const out = outCount.get(node.id) ?? 0;
    if (
      best === null ||
      out > best.out ||
      (out === best.out && inc > best.in)
    ) {
      best = { id: node.id, out, in: inc };
    }
  }
  if (best === null) throw new Error(`incident: scenario '${scenario.id}' has no gateway-like node`);
  return best.id;
}

/** Dependencies (edge.from) of a node, sorted by id. */
function dependenciesOf(scenario: Scenario, nodeId: string): string[] {
  const deps = new Set<string>();
  for (const edge of scenario.edges) {
    if (edge.to === nodeId) deps.add(edge.from);
  }
  return [...deps].sort();
}

/**
 * The hot service: the gateway's most critical dependency that has no
 * redundancy group of its own (a single point of failure). Falls back to
 * the most critical dependency. Ties: lowest id.
 */
function hotServiceId(scenario: Scenario, gatewayId: string): string | null {
  const byId = new Map(scenario.nodes.map((n) => [n.id, n]));
  const deps = dependenciesOf(scenario, gatewayId);
  const better = (
    a: { criticality: number; grouped: boolean; id: string },
    b: { criticality: number; grouped: boolean; id: string } | null,
  ): boolean => {
    if (b === null) return true;
    if (a.grouped !== b.grouped) return !a.grouped;
    if (a.criticality !== b.criticality) return a.criticality > b.criticality;
    return a.id < b.id;
  };
  let best: { criticality: number; grouped: boolean; id: string } | null = null;
  for (const dep of deps) {
    const node = byId.get(dep);
    if (node === undefined) continue;
    const candidate = {
      criticality: node.criticality,
      grouped: node.redundancyGroup !== undefined,
      id: dep,
    };
    if (better(candidate, best)) best = candidate;
  }
  return best?.id ?? null;
}

/**
 * The primary database-style node: the highest-criticality member of the
 * most critical redundancy tier whose id/label reads as the primary.
 * Falls back to the most critical grouped node.
 */
function primaryDataNodeId(scenario: Scenario): string | null {
  const groups = redundancyGroups(scenario);
  let best: { id: string; crit: number; groupCrit: number } | null = null;
  for (const node of [...scenario.nodes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (node.redundancyGroup === undefined) continue;
    const isPrimary = /primary/i.test(node.id) || /primary/i.test(node.label);
    if (!isPrimary) continue;
    const members = groups.get(node.redundancyGroup) ?? [node.id];
    const groupCrit = members.reduce(
      (sum, m) => sum + (scenario.nodes.find((n) => n.id === m)?.criticality ?? 0),
      0,
    );
    if (best === null || groupCrit + node.criticality > best.groupCrit + best.crit) {
      best = { id: node.id, crit: node.criticality, groupCrit };
    }
  }
  return best?.id ?? null;
}

/** The redundancy partition an AZ failure takes down: highest summed
 *  criticality, tie-break by lexicographically smallest group id. */
function azPartition(scenario: Scenario): string | null {
  const groups = redundancyGroups(scenario);
  const critOf = (id: string) => scenario.nodes.find((n) => n.id === id)?.criticality ?? 0;
  let best: string | null = null;
  let bestCrit = -1;
  for (const group of [...groups.keys()].sort()) {
    const members = groups.get(group)!;
    const crit = members.reduce((sum, m) => sum + critOf(m), 0);
    if (crit > bestCrit) {
      best = group;
      bestCrit = crit;
    }
  }
  return best;
}

const retryStorm: IncidentDefinition = {
  id: 'retry-storm',
  label: 'Retry Storm',
  summary:
    'Clients hammer an overloaded gateway with retries while one hot backing service falls over — the classic self-amplifying load incident.',
  buildInjections(scenario) {
    const gateway = gatewayNodeId(scenario);
    const hot = hotServiceId(scenario, gateway);
    const injections: Injection[] = [
      { kind: 'degrade-node', nodeId: gateway, atTick: 1 },
    ];
    if (hot !== null && hot !== gateway) {
      injections.push({ kind: 'fail-node', nodeId: hot, atTick: 2 });
    }
    return injections;
  },
};

const azFailure: IncidentDefinition = {
  id: 'az-failure',
  label: 'AZ Failure',
  summary:
    'One availability zone disappears: every member of the most critical redundancy partition fails at once, so there is nothing to fail over to.',
  buildInjections(scenario) {
    const partition = azPartition(scenario);
    if (partition === null) return [];
    const members = redundancyGroups(scenario).get(partition) ?? [];
    return members
      .sort()
      .map((nodeId): Injection => ({ kind: 'fail-node', nodeId, atTick: 1 }));
  },
};

const dbFailoverLoop: IncidentDefinition = {
  id: 'db-failover-loop',
  label: 'Database Failover Loop',
  summary:
    'The primary database degrades, fails over, and the replica follows — a repeated degrade/fail cycle across ticks, like a failover storm that never settles.',
  buildInjections(scenario) {
    const primary = primaryDataNodeId(scenario);
    if (primary === null) return [];
    const injections: Injection[] = [
      { kind: 'degrade-node', nodeId: primary, atTick: 1 },
      { kind: 'fail-node', nodeId: primary, atTick: 3 },
    ];
    const group = scenario.nodes.find((n) => n.id === primary)?.redundancyGroup;
    if (group !== undefined) {
      const replicas = (redundancyGroups(scenario).get(group) ?? [])
        .filter((m) => m !== primary)
        .sort();
      const replica = replicas[0];
      if (replica !== undefined) {
        injections.push(
          { kind: 'degrade-node', nodeId: replica, atTick: 5 },
          { kind: 'fail-node', nodeId: replica, atTick: 7 },
        );
      }
    }
    return injections;
  },
};

export const INCIDENTS: readonly IncidentDefinition[] = [
  retryStorm,
  azFailure,
  dbFailoverLoop,
];

export function incidentById(id: IncidentId): IncidentDefinition {
  const found = INCIDENTS.find((i) => i.id === id);
  if (found === undefined) {
    throw new Error(`incident: unknown incident id '${id}'`);
  }
  return found;
}
