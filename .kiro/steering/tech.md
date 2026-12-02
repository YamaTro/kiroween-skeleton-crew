---
inclusion: always
---

# Tech Steering

> Draft prepared before Kiro login (2026-11-30).

- **Language:** TypeScript (strict) everywhere.
- **Monorepo:** npm workspaces — `packages/*` (skeleton) and `apps/*`.
  - `@skeleton/core` — pure TS, zero runtime dependencies.
  - `@skeleton/ui` — React components, SVG rendering.
  - `apps/cascade`, `apps/lifeline` — Vite + React static builds.
- **Tests:** Vitest; property-based tests for core determinism
  (fast-check or equivalent). Contract tests in both apps and the UI package.
- **Build/Deploy:** `npm run build` builds both apps to static files; no
  backend, no environment secrets, deployable to any static host.
- **Checks:** `npm run typecheck`, `npm test`, and the contract test suite are
  the verification loop for every spec task. A task is not done while any of
  them fails.
- **Not used:** no databases, no external APIs, no server-side code, no
  analytics. If a feature seems to need one, redesign it as client-side data.
