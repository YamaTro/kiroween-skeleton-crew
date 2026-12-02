---
inclusion: always
---

# Accessibility Steering — WCAG 2.2 AA Baseline

> Draft prepared before Kiro login (2026-11-30).

Both apps are public demos judged in a browser; accessibility is part of the
Design score and a hard requirement here.

## Rules

1. **Keyboard complete.** Every control (preset picker, injection buttons,
   play/pause, scrubber, node selection) is reachable and operable by
   keyboard alone, in a logical order.
2. **Visible focus.** Focus indicator uses the `--focus-ring` token and is
   never suppressed (`outline: none` without replacement is forbidden).
3. **Never color alone.** Node state and score severity are conveyed by
   shape/pattern/text in addition to color.
4. **Live announcements.** New failures are announced via an
   `aria-live="polite"` region; a completed cascade announces its summary
   once (no per-tick chatter).
5. **Graph semantics.** SVG nodes are focusable elements with accessible
   names ("Payment API — failed at tick 12, caused by Database outage").
6. **Reduced motion.** `prefers-reduced-motion` disables pulse/travel
   animations; state changes remain perceivable without motion.
7. **Contrast.** Text tokens meet WCAG 2.2 AA contrast (>= 4.5:1 body,
   >= 3:1 large text/UI components) in the shared theme and both accents.
8. **Targets and text.** Interactive targets >= 40x40 CSS px; all UI text in
   English; no information carried by hover-only tooltips.
