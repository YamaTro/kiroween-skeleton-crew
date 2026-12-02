// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Injection } from '@skeleton/core';
import {
  SimulationView,
  ToggleGroup,
  useSimulation,
  type UseSimulationResult,
} from '../src/index.js';
import {
  FIXTURE_SCENARIO,
  FIXTURE_SEED,
} from './fixture.js';

afterEach(() => {
  cleanup();
});

/**
 * Tests for the additive incident/toggle surface (needed by spec 03's
 * Cascade app): injection buttons that carry a *list* of core injections
 * (an incident, possibly scheduled across ticks) and the generic
 * ToggleGroup used for host-app scenario transforms (mitigations).
 */

describe('incident injection buttons (spec 03 support)', () => {
  it('an incident button applies its whole scheduled injection list', () => {
    vi.useFakeTimers();
    try {
      const incident: readonly Injection[] = [
        { kind: 'fail-node', nodeId: 'db', atTick: 0 },
        { kind: 'degrade-node', nodeId: 'audit', atTick: 1 },
      ];
      render(
        <SimulationView
          title="Incident app"
          accent="cascade"
          presets={[
            {
              id: 'p1',
              label: 'Fixture preset',
              scenario: FIXTURE_SCENARIO,
              seed: FIXTURE_SEED,
            },
          ]}
          injectionButtons={[
            { id: 'combo', label: 'Combo incident', injections: incident },
          ]}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Combo incident' }));
      act(() => {
        vi.advanceTimersByTime(300 * 20);
      });

      // Both incident members took effect: db failed, audit degraded.
      const db = screen.getByRole('button', { name: /^Primary database —/ });
      expect(db.getAttribute('aria-label')).toContain('failed');
      const audit = screen.getByRole('button', { name: /^Audit log —/ });
      expect(audit.getAttribute('aria-label')).toContain('degraded');
    } finally {
      vi.useRealTimers();
    }
  });

  it('a legacy single-injection button still works unchanged', () => {
    vi.useFakeTimers();
    try {
      render(
        <SimulationView
          title="Single app"
          accent="cascade"
          presets={[
            {
              id: 'p1',
              label: 'Fixture preset',
              scenario: FIXTURE_SCENARIO,
              seed: FIXTURE_SEED,
            },
          ]}
          injectionButtons={[
            { id: 'fail-db', label: 'Fail database', injection: { kind: 'fail-node', nodeId: 'db' } },
          ]}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Fail database' }));
      act(() => {
        vi.advanceTimersByTime(300 * 20);
      });
      expect(
        screen.getByRole('button', { name: /^Primary database —/ }).getAttribute('aria-label'),
      ).toContain('failed');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('ToggleGroup (spec 03 mitigation support)', () => {
  it('renders options as keyboard-operable buttons with aria-pressed state', () => {
    const onToggle = vi.fn();
    render(
      <ToggleGroup
        legend="Mitigations"
        options={[
          { id: 'add-replica', label: 'Add Redundancy Member', hint: 'A standby joins the tier' },
          { id: 'bulkhead', label: 'Bulkhead', hint: 'Raise tolerance' },
        ]}
        activeIds={['bulkhead']}
        onToggle={onToggle}
      />,
    );
    const replica = screen.getByRole('button', { name: /Add Redundancy Member/ });
    const bulkhead = screen.getByRole('button', { name: /Bulkhead/ });
    expect(replica.getAttribute('aria-pressed')).toBe('false');
    expect(bulkhead.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(bulkhead);
    expect(onToggle).toHaveBeenCalledWith('bulkhead');
    // native <button> elements: keyboard operable by construction
    expect(replica.tagName).toBe('BUTTON');
    expect(replica.className).toContain('sk-btn');
  });
});

describe('useSimulation.applyInjections', () => {
  it('applies a batch, scheduled members at their own ticks', () => {
    vi.useFakeTimers();
    try {
      let result: UseSimulationResult | undefined;
      function Probe(): JSX.Element {
        result = useSimulation(FIXTURE_SCENARIO, FIXTURE_SEED, []);
        return <p>probe</p>;
      }
      render(<Probe />);
      act(() => {
        result!.applyInjections([{ kind: 'fail-node', nodeId: 'db', atTick: 0 }]);
        result!.play();
      });
      act(() => {
        vi.advanceTimersByTime(300 * 20);
      });
      expect(result!.snapshot.nodeStates['db']).toBe('failed');
      expect(result!.appliedInjections.length).toBe(1);
      expect(result!.appliedInjections[0]!.atTick).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
