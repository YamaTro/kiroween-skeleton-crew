# @skeleton/core

Deterministic causal-failure simulation engine over a dependency graph.

- Spec: `.kiro/specs/01-skeleton-core/` (requirements / design / tasks)
- Public surface: `src/contracts` (types + `CONTRACT_VERSION`) and the
  `createSimulator` factory. Nothing else is public API.
- Deterministic by construction: seeded PRNG only, fixed ticks, scores
  computed from the event log only.

> Implementation status: to be implemented via the Kiro CLI spec workflow
> (spec 01) after Kiro login. This folder currently holds only the package
> manifest and this note.
