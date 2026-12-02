import {
  createSimulator,
  type Injection,
  type Scenario,
  type Scores,
  type SimEvent,
} from '@skeleton/core';
import { MITIGATIONS, type MitigationId } from './mitigations.js';

/**
 * The training debrief — a pure function from the core event log (plus the
 * scenario data the log's causes name) to a plain-language summary: what
 * fell first and why, the deepest cascade chain, and which mitigation would
 * have contained it. No separate instrumentation: everything reads the
 * log the core already recorded.
 *
 * The mitigation recommendation re-runs the same seed + incident with each
 * single mitigation applied (deterministic), so "would have contained it"
 * is verified, not guessed.
 */

export interface SecondaryFailure {
  nodeId: string;
  label: string;
  tick: number;
  /** The cause exactly as the core recorded it in the log. */
  cause: string;
}

export interface DebriefSummary {
  scores: Scores;
  firstSecondaryFailure: SecondaryFailure | null;
  /** Deepest chain of failed nodes along dependency edges, root first. */
  deepestChain: { id: string; label: string }[] | null;
  recommendedMitigation: {
    id: MitigationId;
    label: string;
    description: string;
    /** True when applying it alone removed every secondary failure. */
    contained: boolean;
    reason: string;
    afterScores: Scores;
  } | null;
}

/** Events that are failures not caused directly by an injection. */
function secondaryFailures(log: readonly SimEvent[]) {
  return log.filter(
    (e): e is SimEvent & { kind: 'node-transition' } =>
      e.kind === 'node-transition' && e.to === 'failed' && !e.cause.startsWith('injection:'),
  );
}

/** First secondary failure in tick order (tie: log order). Pure over the log. */
export function firstSecondaryFailure(
  log: readonly SimEvent[],
  scenario: Scenario,
): SecondaryFailure | null {
  const failures = secondaryFailures(log);
  const first = failures[0];
  if (first === undefined) return null;
  const label = scenario.nodes.find((n) => n.id === first.nodeId)?.label ?? first.nodeId;
  return { nodeId: first.nodeId, label, tick: first.tick, cause: first.cause };
}

/**
 * Deepest chain of failed nodes along dependency edges, computed from the
 * log's failed set and the scenario's edge list. Deterministic: candidates
 * are visited in sorted order and ties resolve to the lowest ids.
 */
export function deepestCascadeChain(
  log: readonly SimEvent[],
  scenario: Scenario,
): { id: string; label: string }[] | null {
  const failed = new Set<string>();
  for (const e of log) {
    if (e.kind === 'node-transition' && e.to === 'failed') failed.add(e.nodeId);
  }
  if (failed.size === 0) return null;

  const byFrom = new Map<string, string[]>();
  for (const edge of scenario.edges) {
    const list = byFrom.get(edge.from) ?? [];
    list.push(edge.to);
    byFrom.set(edge.from, list);
  }
  for (const list of byFrom.values()) list.sort();

  // Longest path of failed nodes, memoized, cycle-safe.
  const bestFrom = new Map<string, { length: number; chain: string[] }>();
  const visit = (id: string, seen: Set<string>): { length: number; chain: string[] } => {
    const cached = bestFrom.get(id);
    if (cached !== undefined) return cached;
    if (seen.has(id)) return { length: 0, chain: [] };
    seen.add(id);
    let best: { length: number; chain: string[] } = { length: 0, chain: [] };
    for (const next of byFrom.get(id) ?? []) {
      if (!failed.has(next)) continue;
      const sub = visit(next, seen);
      if (sub.chain.length > best.chain.length) {
        best = sub;
      }
    }
    seen.delete(id);
    const result = { length: best.length + 1, chain: [id, ...best.chain] };
    bestFrom.set(id, result);
    return result;
  };

  let deepest: string[] = [];
  for (const id of [...failed].sort()) {
    const chain = visit(id, new Set()).chain;
    if (chain.length > deepest.length) deepest = chain;
  }
  if (deepest.length === 0) return null;
  return deepest.map((id) => ({
    id,
    label: scenario.nodes.find((n) => n.id === id)?.label ?? id,
  }));
}

function scoresOf(scenario: Scenario, seed: number, injections: readonly Injection[]): Scores {
  const sim = createSimulator(scenario, seed, injections);
  sim.runUntilSettled();
  return sim.scores();
}

function logOf(scenario: Scenario, seed: number, injections: readonly Injection[]): readonly SimEvent[] {
  const sim = createSimulator(scenario, seed, injections);
  sim.runUntilSettled();
  return sim.eventLog();
}

/**
 * Build the full training debrief for one run (scenario + seed + incident
 * injections), including the verified mitigation recommendation. Pure and
 * deterministic: the same inputs always produce the same summary.
 */
export function buildDebrief(
  scenario: Scenario,
  seed: number,
  injections: readonly Injection[],
): DebriefSummary {
  const log = logOf(scenario, seed, injections);
  const scores = scoresOf(scenario, seed, injections);
  const first = firstSecondaryFailure(log, scenario);
  const chain = deepestCascadeChain(log, scenario);

  let recommended: DebriefSummary['recommendedMitigation'] = null;
  if (first !== null) {
    let bestContained: (DebriefSummary['recommendedMitigation'] & { blast: number }) | null = null;
    let bestReduced: (DebriefSummary['recommendedMitigation'] & { blast: number }) | null = null;
    for (const mitigation of MITIGATIONS) {
      const after = mitigation.apply(scenario);
      const afterSim = createSimulator(after, seed, injections);
      afterSim.runUntilSettled();
      const afterLog = afterSim.eventLog();
      const afterScores = afterSim.scores();
      const afterFirst = firstSecondaryFailure(afterLog, after);
      const entry = {
        id: mitigation.id,
        label: mitigation.label,
        description: mitigation.description,
        contained: afterFirst === null,
        reason:
          afterFirst === null
            ? `Applying ${mitigation.label} alone keeps every secondary node up under the same incident and seed.`
            : `Applying ${mitigation.label} alone reduces the blast radius to ${afterScores.blastRadiusCount} failed node(s).`,
        afterScores,
        blast: afterScores.blastRadiusCount,
      };
      if (entry.contained) {
        if (bestContained === null) bestContained = entry;
      } else if (bestReduced === null || entry.blast < bestReduced.blast) {
        bestReduced = entry;
      }
    }
    const pick = bestContained ?? bestReduced;
    if (pick !== null) {
      const { blast: _blast, ...rest } = pick;
      void _blast;
      recommended = rest;
    }
  }

  return {
    scores,
    firstSecondaryFailure: first,
    deepestChain: chain,
    recommendedMitigation: recommended,
  };
}

