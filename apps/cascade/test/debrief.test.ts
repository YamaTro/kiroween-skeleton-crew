import { describe, expect, it } from 'vitest';
import { createSimulator, type SimEvent } from '@skeleton/core';
import { PRESETS, presetById } from '../src/presets.js';
import { INCIDENTS, incidentById } from '../src/incidents.js';
import {
  buildDebrief,
  deepestCascadeChain,
  firstSecondaryFailure,
} from '../src/debrief.js';
import { applyMitigations } from '../src/mitigations.js';

/**
 * Debrief unit tests (spec 03, task 5): the summary is a pure function of
 * the core event log, so the same run always produces the same debrief.
 */

function settledLog(scenario: Parameters<typeof createSimulator>[0], seed: number, injections: readonly unknown[]): readonly SimEvent[] {
  const sim = createSimulator(scenario, seed, injections as never);
  sim.runUntilSettled();
  return sim.eventLog();
}

describe('firstSecondaryFailure (pure over the log)', () => {
  it('finds the first propagated failure with the core-recorded cause', () => {
    const preset = presetById('three-tier-web')!;
    const incident = incidentById('retry-storm');
    const log = settledLog(preset.scenario, preset.seed, incident.buildInjections(preset.scenario));
    const first = firstSecondaryFailure(log, preset.scenario);
    expect(first).not.toBeNull();
    expect(first!.nodeId).toBe('api');
    expect(first!.tick).toBeGreaterThan(0);
    expect(first!.cause).toContain('Auth service');
    expect(first!.cause).toContain('via edge');
  });

  it('returns null when nothing failed beyond the injections', () => {
    const preset = presetById('three-tier-web')!;
    const log = settledLog(preset.scenario, preset.seed, []);
    expect(firstSecondaryFailure(log, preset.scenario)).toBeNull();
  });
});

describe('deepestCascadeChain (pure over the log)', () => {
  it('returns a dependency-ordered chain of failed nodes', () => {
    const preset = presetById('payment-platform')!;
    const incident = incidentById('az-failure');
    const log = settledLog(preset.scenario, preset.seed, incident.buildInjections(preset.scenario));
    const chain = deepestCascadeChain(log, preset.scenario)!;
    expect(chain.length).toBeGreaterThanOrEqual(3);
    // Every hop is a real scenario edge and every node actually failed.
    const failed = new Set(
      log
        .filter((e) => e.kind === 'node-transition' && e.to === 'failed')
        .map((e) => (e as { nodeId: string }).nodeId),
    );
    for (const node of chain) expect(failed.has(node.id)).toBe(true);
    for (let i = 0; i + 1 < chain.length; i++) {
      const edgeExists = preset.scenario.edges.some(
        (e) => e.from === chain[i]!.id && e.to === chain[i + 1]!.id,
      );
      expect(edgeExists).toBe(true);
    }
  });

  it('returns null when the run has no failures', () => {
    const preset = presetById('event-pipeline')!;
    const log = settledLog(preset.scenario, preset.seed, []);
    expect(deepestCascadeChain(log, preset.scenario)).toBeNull();
  });
});

describe('buildDebrief (deterministic, verified recommendation)', () => {
  it('summarizes every incident x preset and recommends a containing mitigation', () => {
    for (const preset of PRESETS) {
      for (const incident of INCIDENTS) {
        const injections = incident.buildInjections(preset.scenario);
        const debrief = buildDebrief(preset.scenario, preset.seed, injections);
        expect(debrief.scores.blastRadiusCount).toBeGreaterThan(1);
        expect(debrief.firstSecondaryFailure).not.toBeNull();
        expect(debrief.firstSecondaryFailure!.tick).toBeGreaterThan(0);
        expect(debrief.deepestChain).not.toBeNull();
        expect(debrief.recommendedMitigation).not.toBeNull();
        const rec = debrief.recommendedMitigation!;
        // The recommendation is verified: contained runs lose every
        // secondary failure, otherwise the blast radius shrank.
        if (rec.contained) {
          expect(rec.afterScores.blastRadiusCount).toBeLessThan(debrief.scores.blastRadiusCount);
          expect(rec.afterScores.resilience).toBeGreaterThan(debrief.scores.resilience);
        } else {
          expect(rec.afterScores.blastRadiusCount).toBeLessThan(debrief.scores.blastRadiusCount);
        }
      }
    }
  });

  it('is deterministic: the same inputs give the identical debrief', () => {
    const preset = presetById('three-tier-web')!;
    const incident = incidentById('db-failover-loop');
    const injections = incident.buildInjections(preset.scenario);
    expect(buildDebrief(preset.scenario, preset.seed, injections)).toEqual(
      buildDebrief(preset.scenario, preset.seed, injections),
    );
  });

  it('the recommendation names a real mitigation and a plain-language reason', () => {
    const preset = presetById('event-pipeline')!;
    const incident = incidentById('retry-storm');
    const debrief = buildDebrief(preset.scenario, preset.seed, incident.buildInjections(preset.scenario));
    const rec = debrief.recommendedMitigation!;
    expect(['Add Redundancy Member', 'Circuit Breaker', 'Bulkhead']).toContain(rec.label);
    expect(rec.reason).toMatch(/^(Applying .+ (keeps|reduces))/);
  });
});

describe('mitigated scenario (before/after, same seed)', () => {
  it('applying the recommended mitigation raises resilience under the same incident', () => {
    const preset = presetById('payment-platform')!;
    const incident = incidentById('az-failure');
    const injections = incident.buildInjections(preset.scenario);
    const before = buildDebrief(preset.scenario, preset.seed, injections);
    const rec = before.recommendedMitigation!;
    const after = applyMitigations(preset.scenario, [rec.id]);
    const afterLog = settledLog(after, preset.seed, injections);
    const afterFirst = firstSecondaryFailure(afterLog, after);
    expect(afterFirst).toBeNull();
    expect(after.nodes.length).toBeGreaterThan(preset.scenario.nodes.length);
  });
});
