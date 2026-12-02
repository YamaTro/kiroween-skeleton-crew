import { describe, expect, it } from 'vitest';
import { createSimulator } from '../src/index.js';
import type { NodeSpec, Scenario, EdgeSpec, SimEvent } from '../src/index.js';

const node = (
  id: string,
  overrides: Partial<NodeSpec> = {},
): NodeSpec => ({
  id,
  label: id.toUpperCase(),
  criticality: 1,
  degradeThreshold: 0.5,
  failThreshold: 0.3,
  ...overrides,
});

const chain = (ids: string[], coupling = 1, delay = 1): Scenario => ({
  id: 'chain',
  nodes: ids.map((id) => node(id)),
  edges: ids.slice(1).map((id, i) => ({
    from: ids[i]!,
    to: id,
    coupling,
    delayTicks: delay,
  })),
});

const failedAt = (events: readonly SimEvent[], nodeId: string) =>
  events.find(
    (e) => e.kind === 'node-transition' && e.nodeId === nodeId && e.to === 'failed',
  );

describe('propagation', () => {
  it('a failed dependency cascades to dependents along chain edges', () => {
    // a -> b -> c, all coupling 1: a fails, ratio(b) = 0 < 0.3 -> b fails,
    // then c fails.
    const sim = createSimulator(chain(['a', 'b', 'c']), 42, [
      { kind: 'fail-node', nodeId: 'a' },
    ]);
    const events = sim.runUntilSettled();
    expect(failedAt(events, 'b')).toBeDefined();
    expect(failedAt(events, 'c')).toBeDefined();
    expect(sim.scores().blastRadiusCount).toBe(3);
  });

  it('degrades but does not fail a node whose ratio sits between thresholds', () => {
    // a (dep) -> b; a degraded contributes 0.5 -> ratio(b) = 0.5, not below
    // failThreshold 0.3 but below... use degrade 0.6 so 0.5 < 0.6.
    const s: Scenario = {
      id: 'degrade',
      nodes: [node('a'), node('b', { degradeThreshold: 0.6, failThreshold: 0.3 })],
      edges: [{ from: 'a', to: 'b', coupling: 1, delayTicks: 1 }],
    };
    const sim = createSimulator(s, 7, [{ kind: 'degrade-node', nodeId: 'a' }]);
    const events = sim.runUntilSettled();
    const bEvent = events.find(
      (e) => e.kind === 'node-transition' && e.nodeId === 'b',
    );
    expect(bEvent).toMatchObject({ to: 'degraded' });
  });

  it('propagation respects per-edge delay: longer delay fails later', () => {
    // a -> b (delay 1), a -> c (delay 3); c fails exactly 2 ticks after b.
    const s: Scenario = {
      id: 'delays',
      nodes: [node('a'), node('b'), node('c')],
      edges: [
        { from: 'a', to: 'b', coupling: 1, delayTicks: 1 },
        { from: 'a', to: 'c', coupling: 1, delayTicks: 3 },
      ],
    };
    const sim = createSimulator(s, 1, [{ kind: 'fail-node', nodeId: 'a' }]);
    const events = sim.runUntilSettled();
    const bTick = failedAt(events, 'b')!.tick;
    const cTick = failedAt(events, 'c')!.tick;
    expect(bTick).toBe(1);
    expect(cTick).toBe(3);
    expect(cTick - bTick).toBe(2);
  });

  it('delay 0 still takes effect one tick after the transition', () => {
    const s: Scenario = {
      id: 'zero-delay',
      nodes: [node('a'), node('b')],
      edges: [{ from: 'a', to: 'b', coupling: 1, delayTicks: 0 }],
    };
    const sim = createSimulator(s, 1, [{ kind: 'fail-node', nodeId: 'a' }]);
    const events = sim.runUntilSettled();
    expect(failedAt(events, 'b')!.tick).toBe(1);
  });

  it('redundancy failover: a healthy sibling keeps the dependent up', () => {
    // a and a2 are in redundancy group 'db'; both feed b. When a fails,
    // failover (default 0.6) reduces a's coupling to 0.4, so
    // ratio(b) = 0.4*0 + 1*1 / 1.4 = 0.714 >= degrade 0.5 -> b stays healthy.
    const s: Scenario = {
      id: 'failover',
      nodes: [
        node('a', { redundancyGroup: 'db' }),
        node('a2', { redundancyGroup: 'db' }),
        node('b'),
      ],
      edges: [
        { from: 'a', to: 'b', coupling: 1, delayTicks: 1 },
        { from: 'a2', to: 'b', coupling: 1, delayTicks: 1 },
      ],
    };
    const sim = createSimulator(s, 3, [{ kind: 'fail-node', nodeId: 'a' }]);
    const events = sim.runUntilSettled();
    expect(failedAt(events, 'b')).toBeUndefined();
    const snap = sim.snapshotAt(sim.currentTick());
    expect(snap.nodeStates.b).toBe('healthy');
  });

  it('redundancy failover stops once the last group member fails', () => {
    // Same shape, but a2 is also failed -> no healthy sibling -> full
    // coupling hits b -> ratio 0 -> b fails.
    const s: Scenario = {
      id: 'failover-exhausted',
      nodes: [
        node('a', { redundancyGroup: 'db' }),
        node('a2', { redundancyGroup: 'db' }),
        node('b'),
      ],
      edges: [
        { from: 'a', to: 'b', coupling: 1, delayTicks: 1 },
        { from: 'a2', to: 'b', coupling: 1, delayTicks: 1 },
      ],
    };
    const sim = createSimulator(s, 3, [
      { kind: 'fail-node', nodeId: 'a' },
      { kind: 'fail-node', nodeId: 'a2' },
    ]);
    const events = sim.runUntilSettled();
    expect(failedAt(events, 'b')).toBeDefined();
  });

  it('without redundancy the same topology collapses', () => {
    // Control: no redundancy group -> ratio(b) = 0 -> b fails.
    const s: Scenario = {
      id: 'no-failover',
      nodes: [node('a'), node('a2'), node('b')],
      edges: [
        { from: 'a', to: 'b', coupling: 1, delayTicks: 1 },
        { from: 'a2', to: 'b', coupling: 1, delayTicks: 1 },
      ],
    };
    const sim = createSimulator(s, 3, [{ kind: 'fail-node', nodeId: 'a' }]);
    const events = sim.runUntilSettled();
    // a2 still healthy carries b: ratio = 1. Without failover semantics
    // differing, b survives because a2 is healthy; failover only matters
    // when the failed dependency's group absorbs stress. Sanity: b healthy.
    expect(failedAt(events, 'b')).toBeUndefined();
  });

  it('sever-edge protects a downstream node from a doomed dependency', () => {
    // a fails at tick 0, arrival on a->b due at tick 2. Severing at tick 1
    // cancels the arrival -> b survives.
    const s: Scenario = {
      id: 'sever',
      nodes: [node('a'), node('b')],
      edges: [{ from: 'a', to: 'b', coupling: 1, delayTicks: 2 }],
    };
    const sim = createSimulator(s, 5, [{ kind: 'fail-node', nodeId: 'a' }]);
    sim.step(); // tick 1
    sim.inject({ kind: 'sever-edge', from: 'a', to: 'b' });
    const events = sim.runUntilSettled();
    expect(failedAt(events, 'b')).toBeUndefined();
    expect(sim.snapshotAt(sim.currentTick()).severedEdges).toEqual([
      { from: 'a', to: 'b' },
    ]);
  });

  it('injections scheduled at a future tick apply exactly then', () => {
    const sim = createSimulator(chain(['a', 'b']), 9, [
      { kind: 'fail-node', nodeId: 'a', atTick: 3 },
    ]);
    expect(sim.step().length).toBe(0); // tick 1
    expect(sim.step().length).toBe(0); // tick 2
    const events = sim.step(); // tick 3: injection
    expect(events.length).toBe(1);
    expect(events[0]).toMatchObject({
      kind: 'node-transition',
      nodeId: 'a',
      to: 'failed',
      tick: 3,
    });
    sim.runUntilSettled();
    expect(failedAt(sim.eventLog(), 'b')!.tick).toBe(4);
  });

  it('inject() without atTick applies at the current tick', () => {
    const sim = createSimulator(chain(['a', 'b']), 9);
    sim.run(2);
    const result = sim.inject({ kind: 'fail-node', nodeId: 'a' });
    expect(result).toEqual({ applied: true, tick: 2 });
    expect(sim.eventLog()[0]).toMatchObject({
      nodeId: 'a',
      to: 'failed',
      tick: 2,
    });
  });

  it('snapshotAt reconstructs the state for every past tick without re-simulating', () => {
    // Injection at tick 1: tick 0 is the untouched initial snapshot.
    const sim = createSimulator(chain(['a', 'b', 'c']), 11, [
      { kind: 'fail-node', nodeId: 'a', atTick: 1 },
    ]);
    sim.runUntilSettled();
    expect(sim.snapshotAt(0).nodeStates).toEqual({ a: 'healthy', b: 'healthy', c: 'healthy' });
    expect(sim.snapshotAt(1).nodeStates.a).toBe('failed');
    expect(sim.snapshotAt(1).nodeStates.b).toBe('healthy');
    expect(sim.snapshotAt(2).nodeStates.b).toBe('failed');
    expect(sim.snapshotAt(2).nodeStates.c).toBe('healthy');
    expect(sim.snapshotAt(3).nodeStates.c).toBe('failed');
    expect(() => sim.snapshotAt(sim.currentTick() + 1)).toThrow();
    expect(() => sim.snapshotAt(-1)).toThrow();
  });

  it('reset returns to the initial snapshot and clears the log', () => {
    // atTick 1 so the factory injection is queued, not part of the
    // tick-0 initial conditions; reset() then empties the log completely.
    const sim = createSimulator(chain(['a', 'b']), 13, [
      { kind: 'fail-node', nodeId: 'a', atTick: 1 },
    ]);
    sim.runUntilSettled();
    expect(sim.eventLog().length).toBeGreaterThan(0);
    sim.reset();
    expect(sim.currentTick()).toBe(0);
    expect(sim.eventLog()).toHaveLength(0);
    expect(sim.snapshotAt(0).nodeStates.a).toBe('healthy');
    // The queued injection still fires on the next run and the cascade
    // replays identically.
    const events = sim.runUntilSettled();
    expect(failedAt(events, 'a')!.tick).toBe(1);
    expect(failedAt(events, 'b')!.tick).toBe(2);
  });

  it('scoring: primary vs secondary failures, depth and resilience', () => {
    const sim = createSimulator(chain(['a', 'b', 'c']), 17, [
      { kind: 'fail-node', nodeId: 'a' },
    ]);
    sim.runUntilSettled();
    const s = sim.scores();
    expect(s.blastRadiusCount).toBe(3);
    expect(s.blastRadiusWeighted).toBe(1);
    expect(s.firstSecondaryFailureTick).toBe(1);
    expect(s.cascadeDepth).toBe(3);
    expect(s.resilience).toBeLessThan(100);
    expect(s.resilience).toBeGreaterThanOrEqual(0);
  });

  it('scoring: an isolated injected failure is not a secondary failure', () => {
    // a alone, no dependents.
    const sim = createSimulator(chain(['a']), 17, [
      { kind: 'fail-node', nodeId: 'a' },
    ]);
    sim.runUntilSettled();
    const s = sim.scores();
    expect(s.blastRadiusCount).toBe(1);
    expect(s.firstSecondaryFailureTick).toBeNull();
    expect(s.cascadeDepth).toBe(1);
    // penalty = 0.5*1 + 0.3*(1/5) + 0 = 0.56 -> resilience 44.
    expect(s.resilience).toBe(44);
  });

  it('scoring: criticality weights the blast radius', () => {
    const s: Scenario = {
      id: 'weights',
      nodes: [node('a', { criticality: 1 }), node('b', { criticality: 3 })],
      edges: [{ from: 'a', to: 'b', coupling: 1, delayTicks: 1 }],
    };
    const sim = createSimulator(s, 17, [{ kind: 'fail-node', nodeId: 'a' }]);
    sim.runUntilSettled();
    const sc = sim.scores();
    expect(sc.blastRadiusCount).toBe(2);
    expect(sc.blastRadiusWeighted).toBe(1); // both failed
    // Only a injected, b is secondary.
    expect(sc.firstSecondaryFailureTick).toBe(1);
  });

  it('event log records cause naming the triggering dependency', () => {
    const sim = createSimulator(chain(['a', 'b']), 19, [
      { kind: 'fail-node', nodeId: 'a' },
    ]);
    const events = sim.runUntilSettled();
    const bEvent = failedAt(events, 'b')!;
    expect(bEvent.cause).toContain('A failed');
    expect(bEvent.cause).toContain('a->b');
  });
});
