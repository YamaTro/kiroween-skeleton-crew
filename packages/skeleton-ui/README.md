# @skeleton/ui

Shared simulation interface over `@skeleton/core`: SVG graph canvas, timeline
scrubber/playback, event feed (aria-live), node inspector, and score panel.
All visuals come from the shared design tokens ("bone & blueprint"); apps may
override only the accent token.

- Spec: `.kiro/specs/02-skeleton-ui/` (implemented; see PROGRESS.md there)
- Accessibility baseline: WCAG 2.2 AA (see `.kiro/steering/accessibility.md`).

Consumes `@skeleton/core` through its public contract only (`@skeleton/core`
entry: contract types + `createSimulator`). Exports: `SimulationView`,
`GraphCanvas`, `Timeline`, `EventFeed`, `NodeInspector`, `ScorePanel`,
`Controls`, `useSimulation`, `SkeletonThemeStyles`, `themeRootProps`,
`layoutGraph`, and the design-token module (`TOKENS`, `CSS_VARS`,
`themeCss`, `tokenDeclarations`).
