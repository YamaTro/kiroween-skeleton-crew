# Tasks — 01 Skeleton Core

> Execution note: these tasks are to be executed with the Kiro CLI spec
> workflow AFTER login (see TODO.md in the contest workspace). They are not
> done yet; checkboxes track the Kiro-driven implementation.

- [x] 1. Scaffold `packages/skeleton-core` (package.json, tsconfig, vitest)
  - npm workspace member `@skeleton/core`, zero runtime dependencies
- [x] 2. Implement contracts module
  - [x] 2.1 Define types per design.md contract sketch; export `CONTRACT_VERSION`
  - [x] 2.2 Add contract snapshot test
- [x] 3. Implement seeded PRNG (mulberry32) and determinism lint
  - [x] 3.1 PRNG unit tests (known sequence for fixed seeds)
  - [x] 3.2 Repo check: no `Math.random` / `Date.now` under `src/`
- [x] 4. Implement graph validation
  - [x] 4.1 Typed errors for dangling edges, duplicate ids, out-of-range values
- [x] 5. Implement simulator
  - [x] 5.1 Tick loop with deterministic ordering and delay queue
  - [x] 5.2 Threshold propagation + redundancy failover factor
  - [x] 5.3 Injection scheduling (immediate and at-tick)
  - [x] 5.4 Event log + snapshot reconstruction for arbitrary tick
  - [x] 5.5 Reset
- [x] 6. Implement scoring from event log only
- [x] 7. Property-based determinism test (same seed -> identical log)
- [x] 8. Run full package test suite and typecheck; record results in PROGRESS

> Implementation completed. Verification (2026-11-30): package suite
> `npm test -w @skeleton/core` 32/32 passed; package and repo-root
> `npm run typecheck` both clean (exit 0). CONTRACT_VERSION = 1; final
> contract additions over the design sketch: `NodeSpec.initialState`,
> `Scenario.redundancyFailoverFactor`, `Scenario.couplingJitter`,
> `SimEvent` node-transition/edge-severed union, `ScenarioValidationError`
> (codes incl. `unknown-injection-target`), `Snapshot`, `Scores`,
> `InjectResult`, `Simulator`.
