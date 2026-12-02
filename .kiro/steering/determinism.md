---
inclusion: always
---

# Determinism Steering — Seeded, Replayable Simulation

> Draft prepared before Kiro login (2026-11-30).

The simulation core is deterministic. This is a correctness requirement, not
a style preference: demos, before/after mitigation comparisons, and tests all
depend on it.

## Rules

1. **Seeded PRNG only.** All randomness in `skeleton-core` comes from the
   seeded PRNG created by the factory (mulberry32). Never use `Math.random`.
2. **No ambient time.** Never use `Date.now`, `performance.now`, or timers to
   influence simulation results. Time in the core is the integer tick.
3. **Deterministic ordering.** Iteration that affects results must be over
   explicitly sorted collections (e.g. arrivals sorted by edge id). Never rely
   on Map/Set iteration order for outcomes.
4. **Scores from the log only.** Scoring reads the event log and nothing else,
   so a replayed log always reproduces the same scores.
5. **UI derives from snapshots.** UI state is `(scenario, injections, seed,
   tick)`; rendering is a pure function of the core snapshot at that tick.
6. **Tests must prove it.** Every core change keeps the property test green:
   same scenario + injections + seed -> byte-identical serialized event log.
   The Determinism Guard hook design (`.kiro/hooks/determinism-guard.md`)
   automates this check.
