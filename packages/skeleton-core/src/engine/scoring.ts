import {
  NodeTransitionEvent,
  Scores,
  SimEvent,
} from '../contracts/types.js';
import { ValidatedGraph } from './graph.js';

/**
 * Scores are computed from the event log (plus the static scenario data the
 * log cannot carry: criticality weights and the edge list). A replayed log
 * always reproduces identical scores.
 */

interface FinalState {
  failed: Set<string>;
  severed: Set<string>;
}

function foldFinalState(log: readonly SimEvent[]): FinalState {
  const failed = new Set<string>();
  const severed = new Set<string>();
  for (const ev of log) {
    if (ev.kind === 'node-transition' && ev.to === 'failed') {
      failed.add(ev.nodeId);
    } else if (ev.kind === 'edge-severed') {
      severed.add(`${ev.from}->${ev.to}`);
    }
  }
  return { failed, severed };
}

function isPrimary(nodeEv: NodeTransitionEvent): boolean {
  return nodeEv.cause.startsWith('injection:');
}

function longestFailedChain(
  graph: ValidatedGraph,
  failed: Set<string>,
  severed: Set<string>,
): number {
  // depth(n) = length of the longest chain of failed dependency nodes ending
  // at n (n included). Memoized DFS; iteration is over sorted edge ids.
  const byFrom = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (severed.has(edge.id)) continue;
    const list = byFrom.get(edge.from) ?? [];
    list.push(edge.id);
    byFrom.set(edge.from, list);
  }
  for (const list of byFrom.values()) list.sort();

  const memo = new Map<string, number>();

  const depth = (nodeId: string, visiting: Set<string>): number => {
    const cached = memo.get(nodeId);
    if (cached !== undefined) return cached;
    if (visiting.has(nodeId)) return 0; // cycle guard; deterministic
    visiting.add(nodeId);
    let best = 0;
    for (const edgeId of byFrom.get(nodeId) ?? []) {
      const to = edgeId.slice(nodeId.length + 2); // strip "from->"
      if (failed.has(to)) {
        best = Math.max(best, depth(to, visiting));
      }
    }
    visiting.delete(nodeId);
    const result = best + 1;
    memo.set(nodeId, result);
    return result;
  };

  let max = 0;
  for (const id of [...failed].sort()) {
    max = Math.max(max, depth(id, new Set()));
  }
  return max;
}

export function computeScores(
  log: readonly SimEvent[],
  graph: ValidatedGraph,
): Scores {
  const { failed, severed } = foldFinalState(log);

  const totalCriticality = [...graph.nodes.values()].reduce(
    (sum, n) => sum + n.criticality,
    0,
  );
  const failedCriticality = [...failed].reduce(
    (sum, id) => sum + (graph.nodes.get(id)?.criticality ?? 0),
    0,
  );
  const blastRadiusWeighted =
    totalCriticality > 0 ? failedCriticality / totalCriticality : 0;

  let firstSecondaryFailureTick: number | null = null;
  for (const ev of log) {
    if (ev.kind !== 'node-transition') continue;
    if (ev.to !== 'failed') continue;
    if (isPrimary(ev)) continue;
    if (firstSecondaryFailureTick === null || ev.tick < firstSecondaryFailureTick) {
      firstSecondaryFailureTick = ev.tick;
    }
  }

  const cascadeDepth = longestFailedChain(graph, failed, severed);

  const speedPenalty =
    firstSecondaryFailureTick === null
      ? 0
      : 1 / (1 + firstSecondaryFailureTick / 8);
  const penalty =
    0.5 * blastRadiusWeighted +
    0.3 * Math.min(cascadeDepth, 5) / 5 +
    0.2 * speedPenalty;
  const resilience = Math.max(
    0,
    Math.min(100, Math.round(100 * (1 - penalty))),
  );

  return {
    blastRadiusCount: failed.size,
    blastRadiusWeighted: Number(blastRadiusWeighted.toFixed(6)),
    firstSecondaryFailureTick,
    cascadeDepth,
    resilience,
  };
}
