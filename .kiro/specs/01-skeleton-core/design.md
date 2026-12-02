# Design — 01 Skeleton Core

> Status: DRAFT prepared before Kiro login (2026-11-30). To be refined and
> implemented via the Kiro CLI spec workflow after login.

## Architecture

```
packages/skeleton-core/
  src/
    contracts/        # PUBLIC contract: types + CONTRACT_VERSION (only export surface)
      types.ts        # NodeSpec, EdgeSpec, Scenario, Injection, SimEvent, Snapshot, Scores
      index.ts
    engine/
      prng.ts         # mulberry32 seeded PRNG
      graph.ts        # validated graph construction
      simulator.ts    # tick loop, propagation scheduling
      scoring.ts      # scores computed from event log only
    index.ts          # re-exports contracts + createSimulator factory
  test/
    determinism.test.ts   # same seed -> identical serialized event log (property-based)
    propagation.test.ts
    contract.test.ts      # contract surface snapshot
```

Layering rule (see `.kiro/steering/architecture.md`): the core imports nothing
from `skeleton-ui` or from any app. Apps import the core only via
`@skeleton/core` -> `src/contracts` types and the factory.

## Key design decisions

1. **Event-sourced state.** The event log is authoritative. Snapshots for any
   tick are folds over the log, which makes timeline scrubbing (spec 02) and
   scoring exact and cheap.
2. **Fixed-tick propagation with a delay queue.** Each edge contributes a
   scheduled "stress" arrival at `tick + delay`. Per tick, arrivals are applied
   in deterministic order (sorted by edge id) so results never depend on
   iteration order of maps/sets.
3. **Seeded PRNG only.** `mulberry32(seed)` created in the factory and threaded
   through the simulator. A lint-level ban on `Math.random` / `Date.now` in
   this package is part of steering (`determinism.md`) and the Determinism
   Guard hook design.
4. **Threshold model, not probabilities everywhere.** A node degrades/fails
   when its healthy-dependency ratio crosses thresholds; the PRNG is used only
   for tie-breaking jitter in coupling where a scenario opts in. This keeps
   cascades explainable ("why did this node fall?" -> the log names the cause),
   which both apps surface in their timelines.
5. **Redundancy groups.** Nodes sharing a `redundancyGroup` id apply a failover
   factor to incoming stress while at least one member is healthy — the single
   mechanism that models both cloud AZ failover (Cascade) and mutual-aid
   infrastructure (Lifeline).

## Contract sketch (to be finalized in implementation)

```ts
export const CONTRACT_VERSION = 1;

export type NodeState = 'healthy' | 'degraded' | 'failed';

export interface NodeSpec {
  id: string;
  label: string;
  criticality: number;        // >= 0 weight for scoring
  redundancyGroup?: string;
  degradeThreshold: number;   // healthy-ratio below which node degrades
  failThreshold: number;      // healthy-ratio below which node fails
}

export interface EdgeSpec {
  from: string;               // dependency
  to: string;                 // dependent
  coupling: number;           // 0..1
  delayTicks: number;         // >= 0
}

export interface Scenario {
  id: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
}

export type Injection =
  | { kind: 'fail-node'; nodeId: string; atTick?: number }
  | { kind: 'degrade-node'; nodeId: string; atTick?: number }
  | { kind: 'sever-edge'; from: string; to: string; atTick?: number };

export interface SimEvent {
  tick: number;
  nodeId: string;
  from: NodeState;
  to: NodeState;
  cause: string;              // human-readable, names the triggering dependency
}

export interface Scores {
  blastRadiusCount: number;
  blastRadiusWeighted: number;  // 0..1
  firstSecondaryFailureTick: number | null;
  cascadeDepth: number;
  resilience: number;           // 0..100
}
```

## Testing strategy

- Property-based determinism test: for generated scenarios and seeds, two runs
  produce identical serialized logs (fast-check or equivalent).
- Unit tests per propagation rule, including redundancy failover and delay
  ordering.
- Contract snapshot test so unintended contract changes fail loudly and route
  into the Contract Drift Guard workflow.
