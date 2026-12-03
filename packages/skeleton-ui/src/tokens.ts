/**
 * Design tokens — "Bone & Blueprint".
 *
 * This module is the runtime source of truth and MUST match
 * `.kiro/steering/design-tokens.md` (drift between the two is a defect).
 *
 * Components read tokens only: they reference CSS custom properties emitted
 * by `themeCss` below (or the layout metrics exported here). No component
 * may hard-code colors, spacing, radii, or font sizes.
 */

/** Token values exactly as specified in .kiro/steering/design-tokens.md. */
export const TOKENS = {
  bg: '#0f2a43',
  gridLine: '#1d4066',
  surface: '#f5efe2',
  surfaceMuted: '#e7ddc8',
  ink: '#14202b',
  inkMuted: '#4a5a68',
  line: '#14202b',
  ok: '#2e7d4f',
  warn: '#b97a0f',
  fail: '#b3352b',
  accentCascade: '#e8641c',
  accentLifeline: '#0f7d7a',
  focusRing: '#ffb020',
  radius: '10px',
  spaceUnit: '8px',
  fontUi: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
  fontMono: 'ui-monospace, "SF Mono", Menlo, monospace',
} as const;

/** CSS custom property name for each token. */
export const CSS_VARS: Record<keyof typeof TOKENS, string> = {
  bg: '--bg',
  gridLine: '--grid-line',
  surface: '--surface',
  surfaceMuted: '--surface-muted',
  ink: '--ink',
  inkMuted: '--ink-muted',
  line: '--line',
  ok: '--ok',
  warn: '--warn',
  fail: '--fail',
  accentCascade: '--accent-cascade',
  accentLifeline: '--accent-lifeline',
  focusRing: '--focus-ring',
  radius: '--radius',
  spaceUnit: '--space-unit',
  fontUi: '--font-ui',
  fontMono: '--font-mono',
};

/** Pixel value of one spacing step (the space unit). */
export const SPACE_UNIT_PX = 8;

/**
 * Layout metrics for the SVG graph, expressed in space units so that graph
 * geometry also derives from the token scale. Single source of the graph
 * geometry constants lives here, not in components.
 */
export const GRAPH_LAYOUT = {
  /** Extra ring radius around degraded nodes. */
  ringRadiusUnits: 2.4,
  /** Half node size, in units. */
  nodeHalfUnits: 1.8,
  labelOffsetUnits: 2.6,
  columnGapUnits: 25,
  rowGapUnits: 13,
  marginUnits: 10,
} as const;

/**
 * Typography scale additions (UI-package extension of the steering table;
 * components must not hard-code font sizes, so the sizes live here).
 */
export const FONT_SIZES = {
  small: '12px',
  medium: '14px',
  large: '22px',
  display: '34px',
} as const;

export type AccentName = 'cascade' | 'lifeline';

/** Full CSS custom property block for one accent. */
export function tokenDeclarations(accent: AccentName = 'cascade'): string {
  const accentHex = accent === 'lifeline' ? TOKENS.accentLifeline : TOKENS.accentCascade;
  return [
    `${CSS_VARS.bg}: ${TOKENS.bg}`,
    `${CSS_VARS.gridLine}: ${TOKENS.gridLine}`,
    `${CSS_VARS.surface}: ${TOKENS.surface}`,
    `${CSS_VARS.surfaceMuted}: ${TOKENS.surfaceMuted}`,
    `${CSS_VARS.ink}: ${TOKENS.ink}`,
    `${CSS_VARS.inkMuted}: ${TOKENS.inkMuted}`,
    `${CSS_VARS.line}: ${TOKENS.line}`,
    '--edge-line: #8fb4d9', // graph edges on the blueprint backdrop (steering: design-tokens.md)
    `${CSS_VARS.ok}: ${TOKENS.ok}`,
    `${CSS_VARS.warn}: ${TOKENS.warn}`,
    `${CSS_VARS.fail}: ${TOKENS.fail}`,
    `${CSS_VARS.accentCascade}: ${TOKENS.accentCascade}`,
    `${CSS_VARS.accentLifeline}: ${TOKENS.accentLifeline}`,
    `${CSS_VARS.focusRing}: ${TOKENS.focusRing}`,
    `${CSS_VARS.radius}: ${TOKENS.radius}`,
    `${CSS_VARS.spaceUnit}: ${TOKENS.spaceUnit}`,
    `${CSS_VARS.fontUi}: ${TOKENS.fontUi}`,
    `${CSS_VARS.fontMono}: ${TOKENS.fontMono}`,
    `--accent: var(${varName(accent)})`,
    '--on-accent: #ffffff',
    '--text-sm: 12px',
    '--text-md: 14px',
    '--text-lg: 22px',
    '--text-display: 34px',
  ].join(';\n');
}

function varName(accent: AccentName): string {
  return accent === 'lifeline' ? CSS_VARS.accentLifeline : CSS_VARS.accentCascade;
}

/**
 * The complete shared stylesheet: token declarations scoped to
 * `.skeleton-theme` (per-instance, so two themed roots may coexist), the
 * component classes, and the reduced-motion and focus rules required by the
 * accessibility steering. Only the accent differs per app.
 */
export function themeCss(accent: AccentName = 'cascade'): string {
  return `
.skeleton-theme {
  ${tokenDeclarations(accent)};
  color: var(--ink);
  font-family: var(--font-ui);
}

/* ---------- focus (accessibility steering rule 2) ---------- */
.skeleton-theme :focus-visible {
  outline: 3px solid var(--focus-ring);
  outline-offset: 2px;
}

/* ---------- surfaces ---------- */
.sk-panel {
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: calc(var(--space-unit) * 1.5);
  font-family: var(--font-ui);
}
.sk-panel--muted {
  background: var(--surface-muted);
}
.sk-panel h2, .sk-panel h3 {
  margin: 0 0 calc(var(--space-unit) * 1);
  font-size: var(--text-md);
  color: var(--ink);
}
.sk-muted { color: var(--ink-muted); }
.sk-mono { font-family: var(--font-mono); }

/* ---------- controls ---------- */
.sk-btn {
  min-height: 40px;
  min-width: 40px;
  padding: calc(var(--space-unit) * 0.5) calc(var(--space-unit) * 1.5);
  border-radius: var(--radius);
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: var(--text-md);
  cursor: pointer;
}
.sk-btn[aria-pressed="true"] {
  background: var(--accent);
  color: var(--on-accent);
  border-color: var(--accent);
}
.sk-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ---------- graph canvas ---------- */
.sk-canvas {
  background-color: var(--bg);
  background-image:
    linear-gradient(var(--grid-line) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px);
  background-size: calc(var(--space-unit) * 6) calc(var(--space-unit) * 6);
  border-radius: var(--radius);
  overflow: auto;
}
.sk-canvas svg { display: block; width: 100%; height: auto; }
.sk-edge {
  stroke: var(--edge-line);
  stroke-width: 2;
}
.sk-edge--severed {
  stroke: var(--ink-muted);
  stroke-dasharray: 2 6;
  opacity: 0.4;
}
.sk-edge--stress {
  stroke: var(--warn);
  stroke-width: 3;
  stroke-dasharray: 6 6;
  animation: sk-travel 0.9s linear infinite;
}
@keyframes sk-travel {
  to { stroke-dashoffset: -24; }
}
.sk-node-label {
  font-size: 13px;
  fill: var(--surface);
  font-family: var(--font-ui);
  text-anchor: middle;
  paint-order: stroke;
  stroke: var(--bg);
  stroke-width: 4px;
  stroke-linejoin: round;
}
.sk-legend {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--space-unit) * 0.5) calc(var(--space-unit) * 2);
  padding: calc(var(--space-unit) * 1) calc(var(--space-unit) * 1.5);
  color: var(--surface);
  font-size: var(--text-sm);
  font-family: var(--font-ui);
}
.sk-legend-item { display: inline-flex; align-items: center; gap: calc(var(--space-unit) * 0.75); }
.sk-legend-line { display: inline-block; width: 26px; border-top: 2px solid var(--edge-line); }
.sk-legend-line--stress { border-top: 3px dashed var(--warn); }
.sk-legend-line--severed { border-top: 2px dotted var(--ink-muted); }
.sk-node--healthy { fill: var(--surface); stroke: var(--ok); }
.sk-node--degraded { fill: var(--surface-muted); stroke: var(--warn); }
.sk-node--failed { fill: var(--surface-muted); stroke: var(--fail); }
.sk-glyph--healthy { stroke: var(--ok); }
.sk-glyph--degraded { stroke: var(--warn); }
.sk-glyph--failed { stroke: var(--fail); }
.sk-ring {
  fill: none;
  stroke: var(--warn);
  stroke-dasharray: 4 4;
}
.sk-node--selected {
  stroke: var(--accent);
  stroke-width: 4;
}

/* ---------- timeline ---------- */
.sk-timeline-track {
  position: relative;
  height: calc(var(--space-unit) * 3);
}
.sk-marker {
  position: absolute;
  top: 0;
  width: 10px;
  height: 10px;
  transform: translateX(-5px) rotate(45deg);
  background: var(--accent);
  border: 1px solid var(--line);
}
.sk-marker--failure {
  background: var(--fail);
  border-radius: 50%;
}
.sk-scrubber {
  width: 100%;
  accent-color: var(--accent);
}

/* ---------- event feed ---------- */
.sk-feed-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: calc(var(--space-unit) * 28);
  overflow-y: auto;
}
.sk-feed-list li {
  padding: calc(var(--space-unit) * 0.5) 0;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-sm);
}
.sk-severity--failed { font-weight: 700; }
.sk-severity--degraded { font-style: italic; }

/* ---------- score panel ---------- */
.sk-score-display {
  font-family: var(--font-mono);
  font-size: var(--text-display);
}
.sk-sev-word-ok { color: var(--ok); font-weight: 700; }
.sk-sev-word-warn { color: var(--warn); font-weight: 700; }
.sk-sev-word-fail { color: var(--fail); font-weight: 700; }

/* ---------- layout ---------- */
.sk-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: calc(var(--space-unit) * 2);
  align-items: start;
}
.sk-stack {
  display: grid;
  gap: calc(var(--space-unit) * 2);
}
@media (max-width: 900px) {
  .sk-layout { grid-template-columns: 1fr; }
}

/* ---------- misc ---------- */
.skeleton-theme h1 {
  font-size: var(--text-lg);
  color: var(--ink);
  margin: 0 0 calc(var(--space-unit) * 0.5);
}
.skeleton-theme dl {
  margin: calc(var(--space-unit) * 0.5) 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: calc(var(--space-unit) * 0.25) calc(var(--space-unit) * 1);
  font-size: var(--text-sm);
}
.skeleton-theme dt { color: var(--ink-muted); }
.skeleton-theme fieldset {
  border: 1px solid var(--line);
  border-radius: var(--radius);
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--space-unit) * 0.5);
  margin-top: calc(var(--space-unit) * 1);
}
.skeleton-theme fieldset legend {
  font-size: var(--text-md);
  font-weight: 600;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: calc(var(--space-unit) * 0.25) calc(var(--space-unit) * 1.25);
}
.sk-timeline-controls {
  display: flex;
  align-items: center;
  gap: calc(var(--space-unit) * 1.5);
  flex-wrap: wrap;
  margin-bottom: calc(var(--space-unit) * 1);
}
.skeleton-theme select {
  min-height: 40px;
  border-radius: var(--radius);
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: var(--text-md);
  padding: calc(var(--space-unit) * 0.25) calc(var(--space-unit) * 0.5);
}

/* ---------- screen-reader-only text ---------- */
.sk-visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
  clip: rect(0 0 0 0);
  overflow: hidden;
  white-space: nowrap;
}

/* ---------- reduced motion (accessibility steering rule 6) ---------- */
@media (prefers-reduced-motion: reduce) {
  .sk-edge--stress,
  .sk-marker,
  .skeleton-theme * {
    animation: none !important;
    transition: none !important;
  }
}
`;
}
