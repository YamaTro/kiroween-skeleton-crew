---
inclusion: always
---

# Architecture Steering — Layering and Dependency Rules

> Draft prepared before Kiro login (2026-11-30).

## Layers (only downward imports allowed)

```
apps/cascade  ──┐
                ├──> packages/skeleton-ui ──> packages/skeleton-core
apps/lifeline ──┘
```

## Rules

1. **No reverse dependencies.** `skeleton-core` imports nothing from
   `skeleton-ui` or any app. `skeleton-ui` imports nothing from any app.
   If a change seems to need an upward import, stop and change the contract
   instead.
2. **Contract-only consumption.** Apps and UI consume the core solely through
   `packages/skeleton-core/src/contracts` (types + `CONTRACT_VERSION`) and the
   `createSimulator` factory. Deep imports into `engine/` are forbidden.
3. **Apps are data, not logic.** Propagation, scoring, layout, and rendering
   live in the skeleton. An app contributes: scenario data, injection
   definitions, scenario transforms (mitigations/preparedness), display
   labels/impact text, and an accent token. If an app grows its own simulation
   or rendering code, that is a defect — move it into the skeleton or drop it.
4. **Contract changes are deliberate.** Any change to exported contract types
   must bump `CONTRACT_VERSION`, update both apps' contract tests, and be
   called out in the commit message. The Contract Drift Guard hook
   (`.kiro/hooks/contract-drift-guard.md`) exists to enforce this.
5. **One skeleton, visibly.** Both apps must use the same UI components and
   the same design tokens; per-app theming is limited to the accent token.
