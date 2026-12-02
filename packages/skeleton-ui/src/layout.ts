import type { Scenario } from '@skeleton/core';
import { GRAPH_LAYOUT, SPACE_UNIT_PX } from './tokens.js';

export interface NodePosition {
  x: number;
  y: number;
  /** Dependency depth (longest path from a root dependency). */
  depth: number;
}

export interface GraphGeometry {
  positions: ReadonlyMap<string, NodePosition>;
  width: number;
  height: number;
  maxDepth: number;
}

function px(units: number): number {
  return units * SPACE_UNIT_PX;
}

/**
 * Deterministic layered layout (spec 02 design decision 4):
 * - layers = dependency depth (longest path from a root dependency);
 * - within a layer, nodes are ordered by id (stable across runs);
 * - cycles are clamped so layout stays bounded and deterministic.
 *
 * Pure function of the scenario; no randomness, no ambient time.
 */
export function layoutGraph(scenario: Scenario): GraphGeometry {
  const nodeIds = scenario.nodes.map((n) => n.id).sort();
  if (nodeIds.length === 0) {
    return { positions: new Map(), width: px(GRAPH_LAYOUT.marginUnits * 2), height: px(GRAPH_LAYOUT.marginUnits * 2), maxDepth: 0 };
  }

  // Longest-path depth via relaxation, capped at |V| passes to bound cycles.
  const depth = new Map<string, number>(nodeIds.map((id) => [id, 0]));
  const cap = scenario.nodes.length;
  for (let pass = 0; pass < cap; pass++) {
    let changed = false;
    for (const e of scenario.edges) {
      const candidate = Math.min((depth.get(e.from) ?? 0) + 1, cap);
      if (candidate > (depth.get(e.to) ?? 0)) {
        depth.set(e.to, candidate);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Group nodes by depth, then order by id inside each layer.
  const byDepth = new Map<number, string[]>();
  for (const id of nodeIds) {
    const d = depth.get(id) ?? 0;
    const layer = byDepth.get(d) ?? [];
    layer.push(id);
    byDepth.set(d, layer);
  }
  const layerDepths = [...byDepth.keys()].sort((a, b) => a - b);

  const positions = new Map<string, NodePosition>();
  let maxRows = 1;
  layerDepths.forEach((d, col) => {
    const layer = (byDepth.get(d) ?? []).sort();
    maxRows = Math.max(maxRows, layer.length);
    layer.forEach((id, row) => {
      positions.set(id, {
        x: px(GRAPH_LAYOUT.marginUnits + col * GRAPH_LAYOUT.columnGapUnits),
        y: px(GRAPH_LAYOUT.marginUnits + row * GRAPH_LAYOUT.rowGapUnits),
        depth: d,
      });
    });
  });

  const maxDepth = layerDepths[layerDepths.length - 1] ?? 0;
  const width = px(GRAPH_LAYOUT.marginUnits * 2 + maxDepth * GRAPH_LAYOUT.columnGapUnits);
  const height = px(GRAPH_LAYOUT.marginUnits * 2 + (maxRows - 1) * GRAPH_LAYOUT.rowGapUnits);
  return { positions, width, height, maxDepth };
}
