import { describe, expect, it } from 'vitest';
import * as contracts from '../src/contracts/index.js';
import * as core from '../src/index.js';
import type {
  NodeSpec,
  Scenario,
  Injection,
  Snapshot,
  Scores,
  SimEvent,
  NodeTransitionEvent,
  EdgeSeveredEvent,
  EdgeSpec,
  NodeState,
  Simulator,
} from '../src/contracts/index.js';

const node = (id: string): NodeSpec => ({
  id,
  label: id.toUpperCase(),
  criticality: 1,
  degradeThreshold: 0.5,
  failThreshold: 0.3,
});

const scenario = (nodes: NodeSpec[], edges: EdgeSpec[]): Scenario => ({
  id: 'test',
  nodes,
  edges,
});

describe('contract surface', () => {
  it('exports CONTRACT_VERSION = 1', () => {
    expect(contracts.CONTRACT_VERSION).toBe(1);
    expect(core.CONTRACT_VERSION).toBe(1);
  });

  it('contracts entry exports exactly the expected runtime values', () => {
    expect(Object.keys(contracts).sort()).toEqual(
      ['CONTRACT_VERSION', 'ScenarioValidationError'],
    );
  });

  it('root entry re-exports contracts and adds only createSimulator', () => {
    expect(Object.keys(core).sort()).toEqual(
      ['CONTRACT_VERSION', 'ScenarioValidationError', 'createSimulator'],
    );
    expect(typeof core.createSimulator).toBe('function');
  });

  it('type surface: public types accept the documented shapes', () => {
    const edgeSpec: EdgeSpec = { from: 'a', to: 'b', coupling: 0.5, delayTicks: 1 };
    const injection: Injection = { kind: 'fail-node', nodeId: 'a', atTick: 0 };
    const state: NodeState = 'healthy';
    const nodeEvent: NodeTransitionEvent = {
      kind: 'node-transition',
      tick: 1,
      nodeId: 'b',
      from: state,
      to: 'failed',
      cause: 'A failed via edge a->b (healthy ratio 0.0000 < 0.3)',
    };
    const edgeEvent: EdgeSeveredEvent = {
      kind: 'edge-severed',
      tick: 2,
      from: 'a',
      to: 'b',
      cause: 'injection: sever-edge a->b',
    };
    const ev: SimEvent = nodeEvent;
    const ev2: SimEvent = edgeEvent;
    expect([ev, ev2]).toBeTruthy();
  });

  it('type surface: Snapshot, Scores, Simulator, Scenario shapes', () => {
    const snap: Snapshot = {
      tick: 1,
      nodeStates: { b: 'failed' },
      severedEdges: [{ from: 'a', to: 'b' }],
    };
    const scores: Scores = {
      blastRadiusCount: 1,
      blastRadiusWeighted: 0.5,
      firstSecondaryFailureTick: 1,
      cascadeDepth: 2,
      resilience: 55,
    };
    const sim: Simulator = core.createSimulator(
      scenario([node('a'), node('b')], [
        { from: 'a', to: 'b', coupling: 0.9, delayTicks: 1 },
      ]),
      1,
      [{ kind: 'fail-node', nodeId: 'a' }],
    );
    expect(snap.tick).toBe(1);
    expect(scores.resilience).toBe(55);
    expect(sim.currentTick()).toBe(0);
  });

  it('createSimulator rejects invalid scenarios with typed errors', () => {
    const bad = (
      s: Parameters<typeof core.createSimulator>[0],
      code: string,
    ) =>
      expect(() => core.createSimulator(s, 0)).toThrowError(
        expect.objectContaining({ code }),
      );

    bad(
      scenario([node('a'), node('a')], []),
      'duplicate-node-id',
    );
    bad(
      scenario([node('a')], [{ from: 'a', to: 'ghost', coupling: 0.5, delayTicks: 0 }]),
      'unknown-edge-endpoint',
    );
    bad(
      scenario([node('a')], [{ from: 'a', to: 'a', coupling: 1.5, delayTicks: 0 }]),
      'invalid-coupling',
    );
    bad(
      scenario([node('a')], [{ from: 'a', to: 'a', coupling: 0.5, delayTicks: -1 }]),
      'invalid-delay',
    );
    bad(scenario([{ ...node('a'), criticality: -1 }], []), 'invalid-criticality');
    bad(
      scenario([{ ...node('a'), failThreshold: 0.9, degradeThreshold: 0.4 }], []),
      'invalid-thresholds',
    );
    bad({ id: '', nodes: [node('a')], edges: [] }, 'empty-scenario-id');
  });

  it('rejects injections targeting unknown nodes or edges', () => {
    expect(() =>
      core.createSimulator(scenario([node('a')], []), 0, [
        { kind: 'fail-node', nodeId: 'nope' },
      ]),
    ).toThrowError(expect.objectContaining({ code: 'unknown-injection-target' }));
    expect(() =>
      core.createSimulator(
        scenario([node('a'), node('b')], []),
        0,
        [{ kind: 'sever-edge', from: 'a', to: 'b' }],
      ),
    ).toThrowError(expect.objectContaining({ code: 'unknown-injection-target' }));
  });
});
