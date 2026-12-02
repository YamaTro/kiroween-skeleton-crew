import type { Scores } from '@skeleton/core';

export interface ScorePanelProps {
  scores: Scores;
  /** Total number of nodes, for context on the blast radius. */
  totalNodes: number;
}

function severityWord(resilience: number): { word: string; className: string } {
  if (resilience >= 80) return { word: 'Resilient', className: 'sk-sev-word-ok' };
  if (resilience >= 50) return { word: 'Strained', className: 'sk-sev-word-warn' };
  return { word: 'Critical', className: 'sk-sev-word-fail' };
}

/**
 * Resilience score and its components. Severity is conveyed by word, not
 * color alone (accessibility steering rule 3); numbers use the mono font.
 */
export function ScorePanel({ scores, totalNodes }: ScorePanelProps): JSX.Element {
  const sev = severityWord(scores.resilience);
  return (
    <div className="sk-panel">
      <h2>Resilience score</h2>
      <p className="sk-score-display" aria-label={`Resilience ${scores.resilience} out of 100, ${sev.word}`}>
        {scores.resilience}
      </p>
      <p>
        <strong className={sev.className}>{sev.word}</strong>{' '}
        <span className="sk-muted">(severity by word and color)</span>
      </p>
      <dl>
        <dt>Failed nodes (blast radius)</dt>
        <dd className="sk-mono">
          {scores.blastRadiusCount} of {totalNodes} ({Math.round(scores.blastRadiusWeighted * 100)}% weighted)
        </dd>
        <dt>First secondary failure</dt>
        <dd className="sk-mono">
          {scores.firstSecondaryFailureTick === null
            ? 'none'
            : `tick ${scores.firstSecondaryFailureTick}`}
        </dd>
        <dt>Cascade depth</dt>
        <dd className="sk-mono">{scores.cascadeDepth}</dd>
      </dl>
    </div>
  );
}
