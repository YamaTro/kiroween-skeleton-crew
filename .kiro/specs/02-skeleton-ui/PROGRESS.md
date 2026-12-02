# PROGRESS — 02 Skeleton UI

> Recorded after the spec-02 implementation pass (all 8 tasks complete).

## Verification results

- `npm test -w @skeleton/ui` — 26 tests passed
  (20 contract-UI tests against the fixed `createSimulator` fixture,
  6 hygiene tests).
- Root `npm test` — 58 tests passed (32 in `@skeleton/core`, 26 in
  `@skeleton/ui`); 7 test files, 0 failures.
- Root `npm run typecheck` — clean (strict, includes the UI package's
  src + test).
- `npm run typecheck -w @skeleton/core` — still clean; `@skeleton/core`
  was not modified.
- `npm run build -w @skeleton/ui` — Vite library build succeeds
  (ESM, `dist/ui.js`, react/react-dom/@skeleton/core external).

## Implementation notes

- The UI consumes the core only through the public contract
  (`@skeleton/core` entry: contract types + `createSimulator`); no deep
  imports into `engine/`, no reverse dependencies.
- `CONTRACT_VERSION` was NOT bumped: the UI only *consumes* the existing
  contract; no exported contract type changed.
- Presentation model: the full settled run is built once per
  (scenario, seed, injections); `tick` is the only UI simulation state;
  rendering is a pure function of `snapshotAt(tick)`; scores for a scrub
  tick come from a deterministic prefix re-run (byte-identical log prefix
  by the core's determinism property).
- Tokens: `src/tokens.ts` is the runtime source of truth and matches
  `.kiro/steering/design-tokens.md` exactly (verified by both the contract
  and hygiene test suites). All component code reads CSS custom
  properties; the hygiene tests ban hard-coded colors, font sizes, and
  `outline: none` outside the tokens module.
- Accessibility: keyboard-operable controls and nodes (SVG `<g
  role="button" tabindex="0">` with accessible names that include state,
  tick, and cause), visible `--focus-ring` focus, state encoded by
  shape/pattern/word (never color alone), `aria-live="polite"` failure and
  cascade-summary announcements, `prefers-reduced-motion` disables
  animations at the CSS level, interactive targets >= 40x40 px.
- No `Math.random`, `Date.now`, `performance.now`, or `new Date` anywhere
  in the UI package source (hygiene test). Playback timers only advance
  the displayed tick of an already-settled run; they cannot influence
  simulation results.
- Root `vite.config.ts` added (esbuild jsx automatic + node test env);
  UI test files opt into jsdom via `@vitest-environment` docblocks so
  root and package-level vitest runs both work.
