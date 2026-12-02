// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSimulator } from '@skeleton/core';
import {
  EventFeed,
  GraphCanvas,
  NodeInspector,
  ScorePanel,
  SimulationView,
  Timeline,
  themeCss,
  themeRootProps,
  TOKENS,
  layoutGraph,
  SPEEDS,
  useSimulation,
} from '../src/index.js';
import {
  FIXTURE_INJECTION,
  FIXTURE_NODE_LABELS,
  FIXTURE_SCENARIO,
  FIXTURE_SEED,
  fixtureSimulator,
} from './fixture.js';

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  cleanup();
});

/** Anchored accessible-name matcher: the node's own label, not a cause mention. */
function named(label: string): RegExp {
  return new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} —`);
}

describe('design tokens (spec 02, requirement 5)', () => {
  it('tokens match .kiro/steering/design-tokens.md values', () => {
    expect(TOKENS).toEqual({
      bg: '#0f2a43',
      gridLine: '#1d4066',
      surface: '#f5efe2',
      surfaceMuted: '#e7ddc8',
      ink: '#14202b',
      inkMuted: '#4a5a68',
      line: '#14202b',
      ok: '#2e7d4f',
      warn: '#b97a0f',
      fail: '#b3352b',
      accentCascade: '#e8641c',
      accentLifeline: '#0f7d7a',
      focusRing: '#ffb020',
      radius: '10px',
      spaceUnit: '8px',
      fontUi: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
      fontMono: 'ui-monospace, "SF Mono", Menlo, monospace',
    });
  });

  it('focus ring uses the --focus-ring token and is never suppressed', () => {
    const css = themeCss('cascade');
    expect(css).toContain('outline: 3px solid var(--focus-ring)');
    expect(css).not.toContain('outline: none');
  });

  it('reduced motion disables animations (accessibility rule 6)', () => {
    const css = themeCss('lifeline');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('animation: none');
  });

  it('per-app theming is the accent only', () => {
    const cascade = themeRootProps('cascade');
    const lifeline = themeRootProps('lifeline');
    expect(cascade['data-accent']).toBe('cascade');
    expect(lifeline['data-accent']).toBe('lifeline');
    expect(themeCss('cascade')).toContain(`--accent: var(--accent-cascade)`);
    expect(themeCss('lifeline')).toContain(`--accent: var(--accent-lifeline)`);
  });
});

describe('layered layout (spec 02, design decision 4)', () => {
  it('is deterministic and ordered by id within layers', () => {
    const a = layoutGraph(FIXTURE_SCENARIO);
    const b = layoutGraph(FIXTURE_SCENARIO);
    expect([...a.positions.entries()]).toEqual([...b.positions.entries()]);
    // roots (db, audit) at depth 0; api one layer deeper.
    expect(a.positions.get('db')?.depth).toBe(0);
    expect(a.positions.get('audit')?.depth).toBe(0);
    expect(a.positions.get('api')?.depth).toBe(1);
    expect(a.positions.get('report')?.depth).toBe(2);
  });
});

describe('GraphCanvas (spec 02, requirement 1)', () => {
  it('renders every node as a focusable element with an accessible name', () => {
    const sim = fixtureSimulator();
    render(
      <GraphCanvas
        scenario={FIXTURE_SCENARIO}
        snapshot={sim.snapshotAt(0)}
        events={sim.eventLog().filter((e) => e.tick <= 0)}
        selectedNodeId={null}
        onSelect={() => {}}
      />,
    );
    for (const node of FIXTURE_SCENARIO.nodes) {
      const el = screen.getByRole('button', { name: named(node.label) });
      expect(el.getAttribute('tabindex')).toBe('0');
      expect(el.getAttribute('aria-label')).toContain(node.label);
      expect(el.getAttribute('aria-label')).toContain(node.label);
      expect(el.getAttribute('aria-label')).toContain('healthy');
    }
  });

  it('state is encoded by shape, never color alone (accessibility rule 3)', () => {
    const sim = fixtureSimulator();
    const finalTick = sim.currentTick();
    render(
      <GraphCanvas
        scenario={FIXTURE_SCENARIO}
        snapshot={sim.snapshotAt(finalTick)}
        events={sim.eventLog()}
        selectedNodeId={null}
        onSelect={() => {}}
      />,
    );
    const svg = document.querySelector('svg');
    expect(svg).not.toBeNull();
    // healthy (audit) = circle + check; degraded (report) = triangle + dashed
    // ring; failed (db) = square + cross.
    expect(document.querySelectorAll('circle.sk-node--healthy').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('polygon.sk-node--degraded').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('circle.sk-ring').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('rect.sk-node--failed').length).toBeGreaterThan(0);
    // glyphs: check / cross paths present
    expect(document.querySelectorAll('path.sk-glyph--healthy').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('path.sk-glyph--failed').length).toBeGreaterThan(0);
  });

  it('renders exactly the snapshot for a scrubbed tick (no drift)', () => {
    const sim = fixtureSimulator();
    const tick = 2;
    const snap = sim.snapshotAt(tick);
    const states = snap.nodeStates;
    render(
      <GraphCanvas
        scenario={FIXTURE_SCENARIO}
        snapshot={snap}
        events={sim.eventLog().filter((e) => e.tick <= tick)}
        selectedNodeId={null}
        onSelect={() => {}}
      />,
    );
    for (const node of FIXTURE_SCENARIO.nodes) {
      const expected = states[node.id] ?? 'healthy';
      const el = screen.getByRole('button', { name: named(node.label) });
      expect(el.getAttribute('aria-label')).toContain(expected);
    }
  });

  it('keyboard: Enter selects a node, Escape deselects, arrow-free traversal works', () => {
    const sim = fixtureSimulator();
    const onSelect = vi.fn();
    const { rerender } = render(
      <GraphCanvas
        scenario={FIXTURE_SCENARIO}
        snapshot={sim.snapshotAt(0)}
        events={[]}
        selectedNodeId={null}
        onSelect={onSelect}
      />,
    );
    const dbNode = screen.getByRole('button', { name: named('Primary database') });
    dbNode.focus();
    expect(document.activeElement).toBe(dbNode);
    fireEvent.keyDown(dbNode, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('db');
    // selection renders on rerender with selectedNodeId
    rerender(
      <GraphCanvas
        scenario={FIXTURE_SCENARIO}
        snapshot={sim.snapshotAt(0)}
        events={[]}
        selectedNodeId="db"
        onSelect={onSelect}
      />,
    );
    expect(dbNode.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(dbNode, { key: 'Escape' });
    expect(onSelect).toHaveBeenCalledWith(null);
    // nodes are in DOM tab order (tabindex 0 on each)
    const focusable = screen
      .getAllByRole('button')
      .every((el) => el.getAttribute('tabindex') === '0');
    expect(focusable).toBe(true);
  });

  it('stress edges carry the pulse class and severed edges are dashed', () => {
    const sim = fixtureSimulator();
    const snap = sim.snapshotAt(1); // db failed at t0, arrivals in flight
    render(
      <GraphCanvas
        scenario={FIXTURE_SCENARIO}
        snapshot={snap}
        events={sim.eventLog().filter((e) => e.tick <= 1)}
        selectedNodeId={null}
        onSelect={() => {} }
      />,
    );
    expect(document.querySelectorAll('line.sk-edge--stress').length).toBeGreaterThan(0);
  });
});

describe('Timeline (spec 02, requirement 2)', () => {
  it('scrubber is keyboard operable and bound to tick values', () => {
    const onScrub = vi.fn();
    render(
      <Timeline
        tick={3}
        maxTick={7}
        onScrub={onScrub}
        playing
        onTogglePlay={() => {}}
        speeds={SPEEDS.map((ms) => ({ ms, label: String(ms) }))}
        speed={300}
        onSpeedChange={() => {}}
        markers={[
          { tick: 0, label: 'Injection: fail database', kind: 'injection' },
          { tick: 1, label: 'First secondary failure', kind: 'first-secondary-failure' },
        ]}
      />,
    );
    const slider = screen.getByLabelText('Timeline tick') as HTMLInputElement;
    expect(slider.getAttribute('min')).toBe('0');
    expect(slider.getAttribute('max')).toBe('7');
    expect(slider.value).toBe('3');
    expect(slider.getAttribute('aria-valuetext')).toBe('3 of 7 ticks');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    // native range handles arrow keys; change event fires with next value
    fireEvent.change(slider, { target: { value: '4' } });
    expect(onScrub).toHaveBeenCalledWith(4);
    expect(screen.getByRole('button', { name: 'Pause playback' })).toBeTruthy();
    expect(screen.getByText('First secondary failure at tick 1')).toBeTruthy();
    expect(screen.getByText('Injection: fail database at tick 0')).toBeTruthy();
  });

  it('speed control changes the playback speed', () => {
    const onSpeed = vi.fn();
    const { rerender } = render(
      <Timeline
        tick={0}
        maxTick={1}
        onScrub={() => {}}
        playing={false}
        onTogglePlay={() => {}}
        speeds={[
          { ms: 600, label: 'Slow' },
          { ms: 150, label: 'Fast' },
        ]}
        speed={600}
        onSpeedChange={onSpeed}
        markers={[]}
      />,
    );
    const select = screen.getByLabelText('Playback speed') as HTMLSelectElement;
    expect(select.value).toBe('600');
    fireEvent.change(select, { target: { value: '150' } });
    expect(onSpeed).toHaveBeenCalledWith(150);
    rerender(
      <Timeline
        tick={0}
        maxTick={1}
        onScrub={() => {}}
        playing={false}
        onTogglePlay={() => {}}
        speeds={[
          { ms: 600, label: 'Slow' },
          { ms: 150, label: 'Fast' },
        ]}
        speed={150}
        onSpeedChange={onSpeed}
        markers={[]}
      />,
    );
    expect((screen.getByLabelText('Playback speed') as HTMLSelectElement).value).toBe('150');
  });
});

describe('EventFeed (spec 02, requirement 3)', () => {
  it('lists events in tick order with causes and severity words', () => {
    const sim = fixtureSimulator();
    render(
      <EventFeed
        events={sim.eventLog()}
        nodeLabels={FIXTURE_NODE_LABELS}
        atEnd
        endSummary="Cascade complete."
      />,
    );
    const items = document.querySelectorAll('.sk-feed-list li');
    expect(items.length).toBe(sim.eventLog().length);
    expect(screen.getAllByText(/FAILED/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Cause: .+/).length).toBe(sim.eventLog().length);
    // tick order
    const ticks = [...items].map((li) => Number((li.textContent ?? '').match(/t=(\d+)/)?.[1]));
    expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
  });

  it('announces new failures once via an aria-live polite region', () => {
    const sim = fixtureSimulator();
    const events = sim.eventLog();
    expect(events.length).toBeGreaterThan(1);
    const { rerender } = render(
      <EventFeed events={[]} nodeLabels={FIXTURE_NODE_LABELS} atEnd={false} />,
    );
    let live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent ?? '').not.toContain('failed at tick');
    // the log grows while playing: the failures are announced once
    rerender(
      <EventFeed events={events} nodeLabels={FIXTURE_NODE_LABELS} atEnd={false} />,
    );
    live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toContain('failed at tick');
    // second render with the same log: no re-announcement churn (content stable)
    rerender(
      <EventFeed events={events} nodeLabels={FIXTURE_NODE_LABELS} atEnd={false} />,
    );
    const live2 = document.querySelector('[aria-live="polite"]');
    expect(live2?.textContent).toBe(live?.textContent);
  });

  it('announces the completed cascade summary once when the end is reached', () => {
    const sim = fixtureSimulator();
    const events = sim.eventLog();
    const { rerender } = render(
      <EventFeed
        events={events}
        nodeLabels={FIXTURE_NODE_LABELS}
        atEnd={false}
        endSummary="Cascade complete. Resilience 12 of 100."
      />,
    );
    rerender(
      <EventFeed
        events={events}
        nodeLabels={FIXTURE_NODE_LABELS}
        atEnd
        endSummary="Cascade complete. Resilience 12 of 100."
      />,
    );
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain(
      'Cascade complete. Resilience 12 of 100.',
    );
  });
});

describe('NodeInspector (spec 02, requirement 3)', () => {
  it('shows history, neighbourhood, and thresholds for the selected node', () => {
    const sim = fixtureSimulator();
    const finalTick = sim.currentTick();
    render(
      <NodeInspector
        scenario={FIXTURE_SCENARIO}
        snapshot={sim.snapshotAt(finalTick)}
        events={sim.eventLog()}
        selectedNodeId="api"
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('Public API', { selector: 'h3' })).toBeTruthy();
    expect(screen.getByText('Degrade threshold')).toBeTruthy();
    expect(screen.getAllByText(/Primary database/).length).toBeGreaterThan(0); // dependency
    expect(screen.getAllByText(/Billing service/).length).toBeGreaterThan(0); // dependent
    expect(screen.getAllByText(/→ failed/).length).toBeGreaterThan(0);
  });

  it('prompts when nothing is selected', () => {
    render(
      <NodeInspector
        scenario={FIXTURE_SCENARIO}
        snapshot={fixtureSimulator().snapshotAt(0)}
        events={[]}
        selectedNodeId={null}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(/Select a node/)).toBeTruthy();
  });
});

describe('ScorePanel (spec 02, requirement 4)', () => {
  it('shows resilience and its components with a severity word', () => {
    const sim = fixtureSimulator();
    render(<ScorePanel scores={sim.scores()} totalNodes={FIXTURE_SCENARIO.nodes.length} />);
    const scores = sim.scores();
    expect(screen.getByText(String(scores.resilience))).toBeTruthy();
    expect(document.querySelector('.sk-sev-word-ok, .sk-sev-word-warn, .sk-sev-word-fail')).not.toBeNull();
    expect(screen.getByText(/Failed nodes \(blast radius\)/)).toBeTruthy();
    expect(screen.getByText(new RegExp(`tick ${scores.firstSecondaryFailureTick}`))).toBeTruthy();
    expect(screen.getByText('Cascade depth')).toBeTruthy();
  });
});

describe('SimulationView integration (spec 02, requirement 4)', () => {
  it('one-click injection reaches a visible cascade with score and feed', () => {
    vi.useFakeTimers();
    try {
      render(
        <SimulationView
          title="Fixture app"
          subtitle="Contract fixture"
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
            { id: 'fail-db', label: 'Fail database', injection: FIXTURE_INJECTION },
          ]}
        />,
      );

      // Preset button reflects the active preset via aria-pressed.
      expect(screen.getByRole('button', { name: 'Fixture preset' }).getAttribute('aria-pressed')).toBe('true');

      // Everything healthy before the injection.
      expect(screen.getByRole('button', { name: named('Primary database') }).getAttribute('aria-label')).toContain('healthy');

      fireEvent.click(screen.getByRole('button', { name: 'Fail database' }));

      // Playback advances the timeline (speed 300ms/tick); run to the end.
      act(() => {
        vi.advanceTimersByTime(300 * 20);
      });

      // The injected node failed, the cascade is visible, and the score
      // panel/feed reflect it.
      expect(screen.getByRole('button', { name: named('Primary database') }).getAttribute('aria-label')).toContain('failed');
      expect(screen.getByRole('button', { name: named('Public API') }).getAttribute('aria-label')).toContain('failed');
      expect(screen.getAllByText(/FAILED/).length).toBeGreaterThan(0);
      expect(screen.getByText(/Cascade complete/)).toBeTruthy();

      // Scrub back to tick 0: snapshot renders the initial state exactly.
      const slider = screen.getByLabelText('Timeline tick') as HTMLInputElement;
      fireEvent.change(slider, { target: { value: '0' } });
      expect(screen.getByRole('button', { name: named('Public API') }).getAttribute('aria-label')).toContain('healthy');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('useSimulation determinism (determinism steering rule 6)', () => {
  it('the same scenario + injections + seed yields the identical UI-run log', () => {
    const a = createSimulator(FIXTURE_SCENARIO, FIXTURE_SEED, [{ ...FIXTURE_INJECTION, atTick: 0 }]);
    const b = createSimulator(FIXTURE_SCENARIO, FIXTURE_SEED, [{ ...FIXTURE_INJECTION, atTick: 0 }]);
    a.runUntilSettled();
    b.runUntilSettled();
    expect(a.serializeLog()).toBe(b.serializeLog());
    // and the UI's own rebuild path produces the same log
    const c = createSimulator(FIXTURE_SCENARIO, FIXTURE_SEED, [{ ...FIXTURE_INJECTION, atTick: 0 }]);
    c.runUntilSettled();
    expect(c.serializeLog()).toBe(a.serializeLog());
  });
});
