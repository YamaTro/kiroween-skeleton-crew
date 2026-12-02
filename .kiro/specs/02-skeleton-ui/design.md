# Design — 02 Skeleton UI

> Status: DRAFT prepared before Kiro login (2026-11-30). To be refined and
> implemented via the Kiro CLI spec workflow after login.

## Architecture

```
packages/skeleton-ui/
  src/
    tokens.ts          # design token definitions (single source; see steering)
    GraphCanvas.tsx    # SVG graph, layered layout, state encoding
    Timeline.tsx       # scrubber + playback controls bound to snapshots
    EventFeed.tsx      # aria-live feed over the core event log
    NodeInspector.tsx  # per-node history and neighbourhood
    ScorePanel.tsx     # resilience score + components
    Controls.tsx       # preset picker + injection buttons (app-supplied config)
    index.ts
  test/
    contract-ui.test.tsx  # renders against a fixed core contract fixture
```

The UI depends on `@skeleton/core` contracts only. It never imports app code.
Apps compose these components and pass domain configuration (presets,
injection buttons, labels, accent token).

## Key design decisions

1. **SVG over canvas** for the graph: nodes stay focusable and screen-reader
   reachable, which the accessibility steering requires.
2. **Snapshot-driven rendering.** The UI holds `tick` as its only simulation
   state; everything rendered derives from `sim.snapshotAt(tick)`. Playback is
   a timer advancing `tick`; determinism of the core guarantees the picture
   matches the log exactly.
3. **State is never color-only.** Healthy = circle + check, degraded =
   triangle marker + dashed ring, failed = filled square + cross. Color tokens
   reinforce, never carry, the meaning.
4. **Layout by dependency depth.** Nodes are layered by longest path from a
   root dependency; within a layer, order by id for stable, deterministic
   layouts across runs.
5. **Reduced motion.** `prefers-reduced-motion` disables pulse animations;
   state changes remain visible via shape/pattern changes.

## Accessibility summary (full rules in steering/accessibility.md)

- All interactive elements keyboard-operable; visible focus ring from tokens.
- Event feed uses `aria-live="polite"`; cascade completion is announced once.
- Minimum contrast 4.5:1 for text tokens in the shared theme.
