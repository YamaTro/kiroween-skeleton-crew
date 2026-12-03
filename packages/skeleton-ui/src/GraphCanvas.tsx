import { useMemo } from 'react';
import type { Scenario, SimEvent, Snapshot } from '@skeleton/core';
import { layoutGraph } from './layout.js';
import { GRAPH_LAYOUT, SPACE_UNIT_PX } from './tokens.js';

export interface GraphCanvasProps {
  scenario: Scenario;
  /** Snapshot for the displayed tick; rendering is a pure function of it. */
  snapshot: Snapshot;
  /** Event log up to the displayed tick (drives accessible names). */
  events: readonly SimEvent[];
  selectedNodeId: string | null;
  onSelect: (nodeId: string | null) => void;
  /** Caption for the graph, e.g. "Dependency graph". */
  caption?: string;
}

const HALF = GRAPH_LAYOUT.nodeHalfUnits * SPACE_UNIT_PX;

function px(units: number): number {
  return units * SPACE_UNIT_PX;
}

/**
 * Last node transition per node, from the event log (deterministic).
 */
function lastTransitions(events: readonly SimEvent[]): Map<string, SimEvent & { kind: 'node-transition' }> {
  const map = new Map<string, SimEvent & { kind: 'node-transition' }>();
  for (const e of events) {
    if (e.kind === 'node-transition') map.set(e.nodeId, e);
  }
  return map;
}

function accessibleName(label: string, state: string, last: (SimEvent & { kind: 'node-transition' }) | undefined): string {
  const bits = [`${label} — ${state}`];
  if (last) {
    bits.push(`${last.from} to ${last.to} at tick ${last.tick}`);
    if (last.cause) bits.push(`caused by ${last.cause}`);
  }
  return bits.join(', ');
}

/**
 * SVG dependency graph. State is NEVER color alone (accessibility steering
 * rule 3): healthy = circle + check, degraded = triangle + dashed ring,
 * failed = square + cross. Color tokens reinforce the shape/pattern channel.
 * Nodes are focusable keyboard-selectable elements with accessible names.
 */
export function GraphCanvas({
  scenario,
  snapshot,
  events,
  selectedNodeId,
  onSelect,
  caption = 'Dependency graph',
}: GraphCanvasProps): JSX.Element {
  const geometry = useMemo(() => layoutGraph(scenario), [scenario]);
  const transitions = useMemo(() => lastTransitions(events), [events]);

  const severedKeys = useMemo(
    () => new Set(snapshot.severedEdges.map((e) => `${e.from}->${e.to}`)),
    [snapshot],
  );

  const edges = useMemo(() => {
    const out: {
      from: string;
      to: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      severed: boolean;
      stress: boolean;
    }[] = [];
    for (const e of scenario.edges) {
      const p1 = geometry.positions.get(e.from);
      const p2 = geometry.positions.get(e.to);
      if (!p1 || !p2) continue;
      const severed = severedKeys.has(`${e.from}->${e.to}`);
      const fromState = snapshot.nodeStates[e.from];
      const toState = snapshot.nodeStates[e.to];
      const stress =
        !severed &&
        (fromState === 'failed' || fromState === 'degraded') &&
        toState !== 'failed';
      // Trim the line at both node boundaries: edges run centre-to-centre,
      // and the node glyphs are painted over the line ends — an arrowhead
      // placed at the centre would be hidden under the target node.
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const trimStart = HALF + 2;
      const trimEnd = HALF + 18; // node radius + arrowhead length
      out.push({
        from: e.from,
        to: e.to,
        x1: p1.x + ux * trimStart,
        y1: p1.y + uy * trimStart,
        x2: p2.x - ux * trimEnd,
        y2: p2.y - uy * trimEnd,
        severed,
        stress,
      });
    }
    return out.sort((a, b) => (a.from + '->' + a.to).localeCompare(b.from + '->' + b.to));
  }, [scenario, geometry, snapshot, severedKeys]);

  const markerId = 'sk-arrowhead';

  return (
    <div className="sk-canvas" role="group" aria-label={caption}>
      <svg
        width={geometry.width}
        height={geometry.height}
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        role="presentation"
      >
        <defs>
          <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" style={{ fill: 'var(--edge-line)' }} />
          </marker>
        </defs>
        {edges.map((e) => (
          <line
            key={`${e.from}->${e.to}`}
            x1={e.x1}
            y1={e.y1}
            x2={e.x2}
            y2={e.y2}
            className={
              e.severed ? 'sk-edge sk-edge--severed' : e.stress ? 'sk-edge sk-edge--stress' : 'sk-edge'
            }
            markerEnd={e.severed ? undefined : `url(#${markerId})`}
          />
        ))}
        {scenario.nodes.map((node) => {
          const pos = geometry.positions.get(node.id);
          if (!pos) return null;
          const state = snapshot.nodeStates[node.id] ?? 'healthy';
          const last = transitions.get(node.id);
          const name = accessibleName(node.label, state, last);
          const selected = selectedNodeId === node.id;
          return (
            <g
              key={node.id}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={name}
              transform={`translate(${pos.x}, ${pos.y})`}
              className={selected ? 'sk-node--selected' : undefined}
              onClick={() => onSelect(selected ? null : node.id)}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
                  ev.preventDefault();
                  onSelect(selected ? null : node.id);
                } else if (ev.key === 'Escape') {
                  onSelect(null);
                }
              }}
            >
              {state === 'healthy' && (
                <>
                  <circle r={HALF} className="sk-node--healthy sk-glyph-shape" strokeWidth={2.5} />
                  <path
                    d={`M ${-HALF * 0.45},${0} L ${-HALF * 0.1},${HALF * 0.4} L ${HALF * 0.55},${-HALF * 0.45}`}
                    className="sk-glyph--healthy"
                    strokeWidth={2.5}
                    fill="none"
                  />
                </>
              )}
              {state === 'degraded' && (
                <>
                  <circle r={px(GRAPH_LAYOUT.ringRadiusUnits)} className="sk-ring" strokeWidth={2} />
                  <polygon
                    points={`0,${-HALF} ${HALF * 0.95},${HALF * 0.7} ${-HALF * 0.95},${HALF * 0.7}`}
                    className="sk-node--degraded sk-glyph-shape"
                    strokeWidth={2.5}
                  />
                  <path
                    d={`M 0,${-HALF * 0.25} L 0,${HALF * 0.15} M ${-HALF * 0.28},${HALF * 0.42} L ${HALF * 0.28},${HALF * 0.42}`}
                    className="sk-glyph--degraded"
                    strokeWidth={2.5}
                    fill="none"
                  />
                </>
              )}
              {state === 'failed' && (
                <>
                  <rect
                    x={-HALF * 0.9}
                    y={-HALF * 0.9}
                    width={HALF * 1.8}
                    height={HALF * 1.8}
                    className="sk-node--failed sk-glyph-shape"
                    strokeWidth={2.5}
                  />
                  <path
                    d={`M ${-HALF * 0.4},${-HALF * 0.4} L ${HALF * 0.4},${HALF * 0.4} M ${HALF * 0.4},${-HALF * 0.4} L ${-HALF * 0.4},${HALF * 0.4}`}
                    className="sk-glyph--failed"
                    strokeWidth={3}
                    fill="none"
                  />
                </>
              )}
              <text
                y={px(GRAPH_LAYOUT.labelOffsetUnits)}
                className="sk-node-label"
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="sk-legend" aria-label="Legend">
        <span className="sk-legend-item">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6.5" fill="var(--surface)" stroke="var(--ok)" strokeWidth="2" />
            <path d="M5,8.2 L7.2,10.4 L11,5.8" stroke="var(--ok)" strokeWidth="2" fill="none" />
          </svg>
          Healthy
        </span>
        <span className="sk-legend-item">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <polygon points="8,2 14,13 2,13" fill="var(--surface-muted)" stroke="var(--warn)" strokeWidth="2" />
          </svg>
          Degraded
        </span>
        <span className="sk-legend-item">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11" fill="var(--surface-muted)" stroke="var(--fail)" strokeWidth="2" />
            <path d="M5.5,5.5 L10.5,10.5 M10.5,5.5 L5.5,10.5" stroke="var(--fail)" strokeWidth="2" />
          </svg>
          Failed
        </span>
        <span className="sk-legend-item">
          <span className="sk-legend-line" aria-hidden="true" /> Depends on
        </span>
        <span className="sk-legend-item">
          <span className="sk-legend-line sk-legend-line--stress" aria-hidden="true" /> Stressed
        </span>
        <span className="sk-legend-item">
          <span className="sk-legend-line sk-legend-line--severed" aria-hidden="true" /> Severed
        </span>
      </div>
    </div>
  );
}
