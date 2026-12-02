import { describe, expect, it } from 'vitest';
import { createSimulator, CONTRACT_VERSION, type Injection, type Scores } from '@skeleton/core';
import { PRESETS, presetById } from '../src/presets.js';
import { INCIDENTS } from '../src/incidents.js';

/**
 * Presets validate against the core's own graph rules (spec 03, task 2):
 * every preset is pushed through `createSimulator`, which runs the full
 * scenario validation from `src/contracts`. A bad preset throws a typed
 * `ScenarioValidationError` here.
 */

describe('presets (spec 03, requirement 1)', () => {
  it('ships exactly the three required architecture presets', () => {
    expect(PRESETS.map((p) => p.label)).toEqual([
      'Three-Tier Web',
      'Event Pipeline',
      'Payment Platform',
    ]);
    expect(PRESETS.map((p) => p.id)).toEqual(['three-tier-web', 'event-pipeline', 'payment-platform']);
  });

  it('every preset validates against the core graph rules', () => {
    for (const preset of PRESETS) {
      const sim = createSimulator(preset.scenario, preset.seed);
      expect(sim.currentTick()).toBe(0);
      expect(sim.eventLog().length).toBe(0);
      sim.runUntilSettled();
      // A clean run with no injections stays healthy and logs nothing.
      expect(sim.scores().blastRadiusCount).toBe(0);
      expect(sim.eventLog().length).toBe(0);
    }
  });

  it('every preset declares a fixed seed and reproducible clean run', () => {
    for (const preset of PRESETS) {
      expect(Number.isInteger(preset.seed)).toBe(true);
      const a = createSimulator(preset.scenario, preset.seed);
      const b = createSimulator(preset.scenario, preset.seed);
      a.runUntilSettled();
      b.runUntilSettled();
      expect(a.serializeLog()).toBe(b.serializeLog());
    }
  });

  it('has redundancy groups for multi-AZ components in every preset', () => {
    for (const preset of PRESETS) {
      const groups = new Map<string, number>();
      for (const node of preset.scenario.nodes) {
        if (node.redundancyGroup === undefined) continue;
        groups.set(node.redundancyGroup, (groups.get(node.redundancyGroup) ?? 0) + 1);
      }
      expect(groups.size).toBeGreaterThanOrEqual(1);
      for (const [group, size] of groups) {
        expect(size).toBeGreaterThanOrEqual(2);
        expect(group).toBeTruthy();
      }
    }
  });

  it('rejects a mutated preset with a broken edge endpoint (typed error)', () => {
    const preset = presetById('three-tier-web')!;
    const broken = {
      ...preset.scenario,
      edges: [...preset.scenario.edges, { from: 'ghost', to: 'api', coupling: 0.5, delayTicks: 1 }],
    };
    expect(() => createSimulator(broken, preset.seed)).toThrowError(/unknown-edge-endpoint/);
  });
});

describe('incidents reach a visible cascade (spec 03, requirement 2)', () => {
  it('every incident x preset produces secondary failures', () => {
    for (const preset of PRESETS) {
      for (const incident of INCIDENTS) {
        const injections = incident.buildInjections(preset.scenario);
        expect(injections.length).toBeGreaterThan(0);
        const sim = createSimulator(preset.scenario, preset.seed, [...injections]);
        sim.runUntilSettled();
        const scores: Scores = sim.scores();
        expect({
          preset: preset.id,
          incident: incident.id,
          blast: scores.blastRadiusCount,
        }).toEqual({
          preset: preset.id,
          incident: incident.id,
          blast: expect.any(Number),
        });
        expect(scores.blastRadiusCount).toBeGreaterThan(1);
        expect(scores.firstSecondaryFailureTick).not.toBeNull();
      }
    }
  });

  it('incident injections are deterministic for the same scenario', () => {
    for (const preset of PRESETS) {
      for (const incident of INCIDENTS) {
        expect(incident.buildInjections(preset.scenario)).toEqual(
          incident.buildInjections(preset.scenario),
        );
      }
    }
  });

  it('the same incident and seed always produce the identical log', () => {
    const preset = presetById('payment-platform')!;
    const retryStorm = INCIDENTS[0]!;
    const injections: Injection[] = [
      ...retryStorm.buildInjections(preset.scenario),
    ];
    const a = createSimulator(preset.scenario, preset.seed, injections);
    const b = createSimulator(preset.scenario, preset.seed, injections);
    a.runUntilSettled();
    b.runUntilSettled();
    expect(a.serializeLog()).toBe(b.serializeLog());
    expect(a.serializeLog()).not.toBe('[]');
  });
});

describe('contract consumption', () => {
  it('consumed contract version is pinned', () => {
    expect(CONTRACT_VERSION).toBe(1);
  });
});
