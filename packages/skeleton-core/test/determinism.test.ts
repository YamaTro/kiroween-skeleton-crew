import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createSimulator } from '../src/index.js';
import type {
  Injection,
  NodeState,
  Scenario,
} from '../src/index.js';

const ids = fc
  .integer({ min: 0, max: 99 })
  .map((n) => `n${n.toString().padStart(2, '0')}`);

const uniqueIds = fc
  .array(ids, { minLength: 1, maxLength: 8 })
  .map((arr) => [...new Set(arr)]);

const scenarioArb: fc.Arbitrary<Scenario> = fc
  .record({
    failover: fc.double({ min: 0, max: 1, noNaN: true }),
    jitter: fc.option(fc.double({ min: 0, max: 0.4, noNaN: true }), {
      nil: undefined,
    }),
    nodeIds: uniqueIds,
    groupFlags: fc.array(fc.boolean(), { minLength: 0, maxLength: 8 }),
  })
  .chain(({ failover, jitter, nodeIds, groupFlags }) => {
    const len = nodeIds.length;
    const nodes = nodeIds.map((id, i) => ({
      id,
      label: id.toUpperCase(),
      criticality: i % 3,
      redundancyGroup: groupFlags[i] ? `g${i % 2}` : undefined,
      degradeThreshold: 0.3 + (i % 4) * 0.1,
      failThreshold: 0.1 + (i % 3) * 0.05,
      initialState: 'healthy' as NodeState,
    }));
    // Edges always connect two distinct existing nodes; k in [0, len-2]
    // offsets to a different node. Single-node scenarios get no edges.
    const edgesArb =
      len >= 2
        ? fc.array(
            fc
              .record({
                i: fc.nat({ max: len - 1 }),
                k: fc.nat({ max: len - 2 }),
                coupling: fc.double({ min: 0, max: 1, noNaN: true }),
                delay: fc.integer({ min: 0, max: 3 }),
              })
              .map(({ i, k, coupling, delay }) => ({
                from: nodeIds[i]!,
                to: nodeIds[(i + 1 + k) % len]!,
                coupling,
                delayTicks: delay,
              })),
            { maxLength: 10 },
          )
        : fc.constant([]);
    return edgesArb.map((edges) => {
      // Deduplicate (from, to) pairs: a second parallel edge is invalid.
      const seen = new Set<string>();
      const deduped = edges.filter((e) => {
        const key = `${e.from}->${e.to}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return {
        id: 'generated',
        nodes,
        edges: deduped,
        redundancyFailoverFactor: failover,
        couplingJitter: jitter,
      } satisfies Scenario;
    });
  });

const injectionsArb: fc.Arbitrary<Injection[]> = fc.array(
  fc
    .record({
      kind: fc.constantFrom<'fail-node' | 'degrade-node' | 'sever-edge'>(
        'fail-node',
        'degrade-node',
        'sever-edge',
      ),
      id: ids,
      atTick: fc.option(fc.integer({ min: 0, max: 2 }), { nil: undefined }),
    })
    .map(({ kind, id, atTick }) => {
      if (kind === 'sever-edge') {
        const n = parseInt(id.slice(1), 10);
        const to = `n${String((n + 1) % 100).padStart(2, '0')}`;
        return { kind, from: id, to, atTick } as Injection;
      }
      return { kind, nodeId: id, atTick } as Injection;
    }),
  { maxLength: 3 },
);

describe('determinism (property-based)', () => {
  it(
    'same scenario + injections + seed -> byte-identical serialized event log',
    { timeout: 60000 },
    () => {
      const seedArb = fc.integer({ min: 0, max: 0xffffffff });

      const run = (scenario: Scenario, injections: Injection[], seed: number) => {
        // Drop injections whose targets do not exist (invalid scenarios are
        // rejected; we only measure determinism of valid ones).
        const nodeIds = new Set(scenario.nodes.map((n) => n.id));
        const edgeKeys = new Set(scenario.edges.map((e) => `${e.from}->${e.to}`));
        const valid = injections.filter((inj) =>
          inj.kind === 'sever-edge'
            ? edgeKeys.has(`${inj.from}->${inj.to}`)
            : nodeIds.has(inj.nodeId),
        );
        const sim = createSimulator(scenario, seed, valid);
        sim.runUntilSettled(40);
        return sim.serializeLog();
      };

      const property = fc
        .property(scenarioArb, injectionsArb, seedArb, (scenario, injections, seed) => {
          const first = run(scenario, injections, seed);
          const second = run(scenario, injections, seed);
          expect(first).toBe(second);
        });

      // fast-check v3: check() returns { failed: boolean, counterexample? }.
      const result = fc.check(property, { numRuns: 200 });
      if (result.failed) {
        console.error('counterexample:', JSON.stringify(result.counterexample));
      }
      expect(result.failed).toBe(false);
    },
  );

  it('reset() replays the identical log', () => {
    const scenario: Scenario = {
      id: 'replay',
      nodes: ['a', 'b', 'c'].map((id) => ({
        id,
        label: id.toUpperCase(),
        criticality: 1,
        degradeThreshold: 0.5,
        failThreshold: 0.3,
      })),
      edges: [
        { from: 'a', to: 'b', coupling: 0.9, delayTicks: 1 },
        { from: 'b', to: 'c', coupling: 0.8, delayTicks: 2 },
      ],
      couplingJitter: 0.2,
    };
    const sim = createSimulator(scenario, 4242, [
      { kind: 'fail-node', nodeId: 'a' },
    ]);
    sim.runUntilSettled();
    const before = sim.serializeLog();
    sim.reset();
    sim.runUntilSettled();
    const after = sim.serializeLog();
    expect(after).toBe(before);
  });
});
