import type { Scenario, SimEvent, Snapshot } from '@skeleton/core';

export interface NodeInspectorProps {
  scenario: Scenario;
  snapshot: Snapshot;
  /** Events up to the displayed tick, tick order. */
  events: readonly SimEvent[];
  selectedNodeId: string | null;
  onClose: () => void;
}

/**
 * Per-node detail view: state history (from the event log), dependencies and
 * dependents (from the scenario edges), and thresholds/criticality from the
 * node spec. Purely derived from contract data.
 */
export function NodeInspector({
  scenario,
  snapshot,
  events,
  selectedNodeId,
  onClose,
}: NodeInspectorProps): JSX.Element {
  const node = scenario.nodes.find((n) => n.id === selectedNodeId);
  if (!node) {
    return (
      <div className="sk-panel">
        <h2>Node inspector</h2>
        <p className="sk-muted">Select a node in the graph (click or focus and press Enter) to inspect it.</p>
      </div>
    );
  }

  const state = snapshot.nodeStates[node.id] ?? 'healthy';
  const history = events.filter(
    (e): e is SimEvent & { kind: 'node-transition' } =>
      e.kind === 'node-transition' && e.nodeId === node.id,
  );
  const dependencies = scenario.edges
    .filter((e) => e.to === node.id)
    .sort((a, b) => a.from.localeCompare(b.from));
  const dependents = scenario.edges
    .filter((e) => e.from === node.id)
    .sort((a, b) => a.to.localeCompare(b.to));
  const labelOf = (id: string): string =>
    scenario.nodes.find((n) => n.id === id)?.label ?? id;

  return (
    <div className="sk-panel">
      <h2>Node inspector</h2>
      <h3>{node.label}</h3>
      <button type="button" className="sk-btn" onClick={onClose} aria-label={`Close inspector for ${node.label}`}>
        Close
      </button>
      <dl>
        <dt>Current state</dt>
        <dd>{state}</dd>
        <dt>Node ID</dt>
        <dd className="sk-mono">{node.id}</dd>
        <dt>Criticality</dt>
        <dd>{node.criticality}</dd>
        {node.redundancyGroup ? (
          <>
            <dt>Redundancy group</dt>
            <dd>{node.redundancyGroup}</dd>
          </>
        ) : null}
        <dt>Degrade threshold</dt>
        <dd>{node.degradeThreshold}</dd>
        <dt>Failure threshold</dt>
        <dd>{node.failThreshold}</dd>
      </dl>
      <h3>Dependencies</h3>
      {dependencies.length === 0 ? (
        <p className="sk-muted">None (root dependency).</p>
      ) : (
        <ul>
          {dependencies.map((e) => (
            <li key={`${e.from}->${e.to}`}>
              {labelOf(e.from)} (coupling {e.coupling}, delay {e.delayTicks} tick(s))
            </li>
          ))}
        </ul>
      )}
      <h3>Dependents</h3>
      {dependents.length === 0 ? (
        <p className="sk-muted">None.</p>
      ) : (
        <ul>
          {dependents.map((e) => (
            <li key={`${e.from}->${e.to}`}>
              {labelOf(e.to)} (coupling {e.coupling}, delay {e.delayTicks} tick(s))
            </li>
          ))}
        </ul>
      )}
      <h3>State history</h3>
      {history.length === 0 ? (
        <p className="sk-muted">No transitions recorded so far.</p>
      ) : (
        <ul>
          {history.map((e, i) => (
            <li key={i}>
              <span className="sk-mono">t={e.tick}</span> {e.from} → {e.to} — {e.cause}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
