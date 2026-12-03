---
inclusion: always
---

# Design Token Steering — "Bone & Blueprint"

> Draft prepared before Kiro login (2026-11-30). Token values below are the
> agreed starting palette; the implementation in
> `packages/skeleton-ui/src/tokens.ts` is the runtime source of truth and must
> match this file (drift between the two is a defect).

## Concept

A skeleton drawn on blueprint paper: bone-white surfaces and ink lines over a
faint blueprint grid. Both apps share this system; only the accent differs
(Cascade: signal orange; Lifeline: lifeline teal).

## Rules

1. Components read **tokens only** — no hard-coded colors, spacing, radii, or
   font sizes in component code.
2. Node state is encoded by **shape + pattern + label**, with color as a
   reinforcing channel only (see accessibility steering).
3. Per-app theming = overriding `--accent` (and its on-accent foreground)
   only. Everything else is shared.

## Core tokens (starting values)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0f2a43` | blueprint backdrop |
| `--grid-line` | `#1d4066` | blueprint grid |
| `--surface` | `#f5efe2` | bone-white panels |
| `--surface-muted` | `#e7ddc8` | secondary panels |
| `--ink` | `#14202b` | primary text on bone |
| `--ink-muted` | `#4a5a68` | secondary text |
| `--line` | `#14202b` | borders on bone |
| `--edge-line` | `#8fb4d9` | graph edges on the blueprint backdrop (added 2026-12-04 for legibility: ink lines were unreadable on `--bg`) |
| `--ok` | `#2e7d4f` | healthy |
| `--warn` | `#b97a0f` | degraded |
| `--fail` | `#b3352b` | failed |
| `--accent-cascade` | `#e8641c` | Cascade accent |
| `--accent-lifeline` | `#0f7d7a` | Lifeline accent |
| `--focus-ring` | `#ffb020` | visible focus indicator |
| `--radius` | `10px` | panel radius |
| `--space-unit` | `8px` | spacing scale base |
| `--font-ui` | `"Avenir Next", "Segoe UI", system-ui, sans-serif` | UI text |
| `--font-mono` | `ui-monospace, "SF Mono", Menlo, monospace` | ticks, scores, ids |

Contrast: `--ink` on `--surface` and `--ink-muted` on `--surface` must meet
WCAG 2.2 AA (>= 4.5:1 for body text). Verify when values change.
