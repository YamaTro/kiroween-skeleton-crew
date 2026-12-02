import { useEffect, useRef, useState } from 'react';
import type { SimEvent } from '@skeleton/core';

export interface EventFeedProps {
  /** Events up to the displayed tick, in tick order. */
  events: readonly SimEvent[];
  nodeLabels: ReadonlyMap<string, string>;
  /**
   * True when the displayed tick has reached the end of the settled run.
   * The cascade summary is announced exactly once per arrival at the end.
   */
  atEnd: boolean;
  /** Summary text for the completed cascade (host may include the score). */
  endSummary?: string;
}

function describe(e: SimEvent, nodeLabels: ReadonlyMap<string, string>): string {
  if (e.kind === 'edge-severed') {
    const from = nodeLabels.get(e.from) ?? e.from;
    const to = nodeLabels.get(e.to) ?? e.to;
    return `${from} to ${to} edge severed at tick ${e.tick} — ${e.cause}`;
  }
  const label = nodeLabels.get(e.nodeId) ?? e.nodeId;
  return `${label}: ${e.from} to ${e.to} at tick ${e.tick} — ${e.cause}`;
}

/**
 * Event feed: "what fell, when, and why" in tick order with the recorded
 * cause, plus an aria-live polite region announcing new failures once (no
 * per-tick chatter) and the completed cascade summary once.
 */
export function EventFeed({ events, nodeLabels, atEnd, endSummary }: EventFeedProps): JSX.Element {
  const [announcement, setAnnouncement] = useState('');
  const announcedCount = useRef(0);
  const wasAtEnd = useRef(false);

  useEffect(() => {
    if (events.length > announcedCount.current) {
      const fresh = events
        .slice(announcedCount.current)
        .filter((e): e is SimEvent & { kind: 'node-transition' } => e.kind === 'node-transition' && e.to === 'failed');
      announcedCount.current = events.length;
      if (fresh.length > 0) {
        const lines = fresh.map((e) => `${nodeLabels.get(e.nodeId) ?? e.nodeId} failed at tick ${e.tick}`);
        setAnnouncement(`Failure: ${lines.join('. ')}.`);
      }
    } else if (events.length < announcedCount.current) {
      // The run was rebuilt/reset; re-arm announcements.
      announcedCount.current = events.length;
    }
  }, [events, nodeLabels]);

  useEffect(() => {
    if (atEnd && !wasAtEnd.current) {
      setAnnouncement(
        endSummary ?? 'Cascade complete.',
      );
    }
    wasAtEnd.current = atEnd;
  }, [atEnd, endSummary]);

  return (
    <div className="sk-panel">
      <h2>Event log</h2>
      <div role="status" aria-live="polite" className="sk-visually-hidden">
        {announcement}
      </div>
      {events.length === 0 ? (
        <p className="sk-muted">No events yet. Inject a failure or press Play.</p>
      ) : (
        <ol className="sk-feed-list">
          {events.map((e, i) => {
              const isFailed =
                e.kind === 'node-transition' && e.to === 'failed';
              const isDegraded =
                e.kind === 'node-transition' && e.to === 'degraded';
              return (
                <li key={i} className={isFailed ? 'sk-severity--failed' : isDegraded ? 'sk-severity--degraded' : undefined}>
                  <span className="sk-mono">t={e.tick}</span>{' '}
                  {e.kind === 'node-transition' ? (
                    <>
                      <strong>{isFailed ? 'FAILED' : isDegraded ? 'DEGRADED' : 'CHANGED'}</strong>{' '}
                      {nodeLabels.get(e.nodeId) ?? e.nodeId}: {e.from} → {e.to}
                    </>
                  ) : (
                    <>
                      <strong>SEVERED</strong> {nodeLabels.get(e.from) ?? e.from} → {nodeLabels.get(e.to) ?? e.to}
                    </>
                  )}
                  <br />
                  <span className="sk-muted">Cause: {e.cause}</span>
                </li>
              );
            })}
        </ol>
      )}
    </div>
  );
}
