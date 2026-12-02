# Design — 04 App: Lifeline

> Status: DRAFT prepared before Kiro login (2026-11-30). To be refined and
> implemented via the Kiro CLI spec workflow after login.

## Architecture

```
apps/lifeline/
  src/
    presets.ts       # core Scenario data: coastal city, river town
    disasters.ts     # disaster definitions -> core Injection lists
    preparedness.ts  # scenario transforms (pure functions Scenario -> Scenario)
    impacts.ts       # node id -> plain-language impact text (app data)
    App.tsx          # composes @skeleton/ui with Lifeline config + accent token
  test/
    contract.test.ts  # consumes @skeleton/core contract (drift-guard target)
    presets.test.ts   # every preset validates against the core graph rules
```

Lifeline imports `@skeleton/core` and `@skeleton/ui` only — exactly like
Cascade. The fact that the two apps share zero domain concepts yet run on one
engine is the Skeleton Crew claim, and the contract tests of both apps are
what the Contract Drift Guard hook protects.

## Key design decisions

1. **Same skeleton, different world.** No Lifeline concept (earthquake, flood,
   hospital) appears in the core or UI packages; everything domain-specific is
   data in this app folder.
2. **Impact text as data.** Plain-language consequences live in `impacts.ts`
   keyed by node id, keeping wording reviewable without touching logic.
3. **Preparedness = scenario transforms**, mirroring Cascade's mitigations so
   the shared pattern is visible in both apps.
4. **Static hosting**, identical pipeline to Cascade.
