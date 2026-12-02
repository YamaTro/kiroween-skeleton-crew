# Cascade — Cloud Outage Training

App 1 of 2 on the shared skeleton (Kiroween 2026, Skeleton Crew).

Pick a microservice architecture preset, inject an incident — **Retry Storm**,
**AZ Failure**, **Database Failover Loop** — and watch the cascade. Then apply
mitigations (redundancy, circuit breakers, bulkheads) and re-run the *same*
incident with the *same* seed to see the before/after resilience score, plus a
debrief that names the first secondary failure, the deepest cascade chain,
and the mitigation that would have contained it.

Cascade contains no simulation logic: presets, incidents, and mitigations are
data and pure transforms over `@skeleton/core` + `@skeleton/ui`.

- Spec: `.kiro/specs/03-app-cascade/` (implemented)
- `src/presets.ts` — three architecture scenarios, fixed seeds, multi-AZ tiers
- `src/incidents.ts` — incidents as named lists of core injections
- `src/mitigations.ts` — pure `Scenario -> Scenario` transforms
- `src/debrief.ts` — event-log -> training summary (pure, tested)
- `src/App.tsx` — composition of `@skeleton/ui` with Cascade's data and the
  Cascade accent token only

```sh
npm run build -w cascade   # static site to dist/
npm run preview -w cascade # serve the built site
```
