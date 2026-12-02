# Design — 03 App: Cascade

> Status: DRAFT prepared before Kiro login (2026-11-30). To be refined and
> implemented via the Kiro CLI spec workflow after login.

## Architecture

```
apps/cascade/
  src/
    presets.ts     # core Scenario data: three-tier, event pipeline, payments
    incidents.ts   # incident definitions -> core Injection lists
    mitigations.ts # scenario transforms (pure functions Scenario -> Scenario)
    debrief.ts     # event-log -> training summary (pure, tested)
    App.tsx        # composes @skeleton/ui with Cascade config + accent token
  test/
    contract.test.ts  # consumes @skeleton/core contract (drift-guard target)
    presets.test.ts   # every preset validates against the core graph rules
```

Cascade imports `@skeleton/core` (contracts + factory) and `@skeleton/ui`
only. It contains no propagation, scoring, or rendering logic of its own.

## Key design decisions

1. **Incidents as data.** Each incident is a named list of core injections
   (the Failover Loop expands to scheduled injections across ticks), so new
   incidents are content, not code paths.
2. **Mitigations as pure scenario transforms.** Before/after comparison is
   then just two deterministic runs of the same seed — the core's determinism
   does the work.
3. **Debrief from the log.** The summary walks the event log's cause chain;
   no separate instrumentation.
4. **Static hosting.** Vite build to static files (no backend), deployable to
   any static host for judge access.
