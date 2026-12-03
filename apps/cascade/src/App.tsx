import { useMemo, useState } from 'react';
import { createSimulator, type Injection, type Scores } from '@skeleton/core';
import {
  Controls,
  EventFeed,
  GraphCanvas,
  NodeInspector,
  ScorePanel,
  SPEEDS,
  SkeletonThemeStyles,
  Timeline,
  ToggleGroup,
  themeRootProps,
  TOKENS,
  useSimulation,
} from '@skeleton/ui';
import { PRESETS, presetById, type CascadePreset } from './presets.js';
import { INCIDENTS, type IncidentId } from './incidents.js';
import {
  applyMitigations,
  MITIGATIONS,
  type MitigationId,
} from './mitigations.js';
import { buildDebrief, type DebriefSummary } from './debrief.js';

/**
 * Cascade's app shell. It contains no simulation, scoring, or rendering
 * logic of its own: the core provides the deterministic runs (via
 * `createSimulator` / `useSimulation`), and every visual comes from
 * `@skeleton/ui`. The app contributes domain data (presets, incidents,
 * mitigations, labels) and the Cascade accent token only.
 */

function settledScores(
  scenario: Parameters<typeof createSimulator>[0],
  seed: number,
  injections: readonly Injection[],
): Scores {
  const sim = createSimulator(scenario, seed, injections);
  sim.runUntilSettled();
  return sim.scores();
}

export function App(): JSX.Element {
  const [presetId, setPresetId] = useState(PRESETS[0]!.id);
  const [incidentId, setIncidentId] = useState<IncidentId | null>(null);
  const [mitigationIds, setMitigationIds] = useState<readonly MitigationId[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const preset: CascadePreset = presetById(presetId) ?? PRESETS[0]!;
  const incident = incidentId === null ? null : INCIDENTS.find((i) => i.id === incidentId) ?? null;

  // Incident injections, derived purely from the (unmitigated) scenario and
  // kept referentially stable so the simulation hook only rebuilds when
  // the incident or the architecture actually changes.
  const incidentInjections = useMemo(() => {
    const map = new Map<string, readonly Injection[]>();
    for (const i of INCIDENTS) map.set(i.id, [...i.buildInjections(preset.scenario)]);
    return map;
  }, [preset]);
  const injections = incident === null ? [] : incidentInjections.get(incident.id) ?? [];

  // Mitigations are pure scenario transforms: same seed, same incident,
  // edited scenario — the core's determinism does the rest.
  const scenario = useMemo(
    () => applyMitigations(preset.scenario, mitigationIds),
    [preset, mitigationIds],
  );

  const sim = useSimulation(scenario, preset.seed, injections);

  const nodeLabels = useMemo(() => {
    const m = new Map<string, string>();
    for (const n of scenario.nodes) m.set(n.id, n.label);
    return m;
  }, [scenario]);

  const markers = useMemo(() => {
    const out: { tick: number; label: string; kind: 'injection' | 'first-secondary-failure' }[] =
      sim.appliedInjections.map((a) => ({
        tick: a.atTick,
        label: `Injection: ${
          a.injection.kind === 'fail-node'
            ? `fail ${nodeLabels.get(a.injection.nodeId) ?? a.injection.nodeId}`
            : a.injection.kind === 'degrade-node'
              ? `degrade ${nodeLabels.get(a.injection.nodeId) ?? a.injection.nodeId}`
              : `sever ${a.injection.from} to ${a.injection.to}`
        }`,
        kind: 'injection' as const,
      }));
    if (sim.scoresAtTick.firstSecondaryFailureTick !== null) {
      out.push({
        tick: sim.scoresAtTick.firstSecondaryFailureTick,
        label: 'First secondary failure',
        kind: 'first-secondary-failure',
      });
    }
    return out;
  }, [sim.appliedInjections, sim.scoresAtTick, nodeLabels]);

  const speedOptions = SPEEDS.map((ms) => ({
    ms,
    label: ms >= 600 ? 'Slow' : ms <= 150 ? 'Fast' : 'Normal',
  }));

  const atEnd = sim.maxTick > 0 && sim.tick >= sim.maxTick;
  const endSummary = `Cascade complete. Failed nodes: ${sim.finalScores.blastRadiusCount}. Resilience ${sim.finalScores.resilience} of 100.`;

  // Before/after and debrief: deterministic runs of the same incident and
  // seed, before any mitigation vs. with the trainee's mitigations.
  const comparison = useMemo(() => {
    if (incident === null || injections.length === 0) return null;
    return {
      before: settledScores(preset.scenario, preset.seed, injections),
      after: settledScores(scenario, preset.seed, injections),
    };
  }, [preset, incident, injections, scenario]);

  const debrief = useMemo<DebriefSummary | null>(() => {
    if (incident === null || injections.length === 0) return null;
    return buildDebrief(preset.scenario, preset.seed, injections);
  }, [preset, incident, injections]);

  const injectionButtons = useMemo(
    () =>
      INCIDENTS.map((i) => ({
        id: i.id,
        label: i.label,
        injections: incidentInjections.get(i.id) ?? [],
      })),
    [incidentInjections],
  );

  const handleInject = (list: readonly Injection[]) => {
    const match = INCIDENTS.find((i) => incidentInjections.get(i.id) === list);
    if (match === undefined) return;
    setIncidentId(match.id);
    setSelectedNodeId(null);
    sim.reset();
    sim.play();
  };

  const handleSelectPreset = (id: string) => {
    setPresetId(id);
    setIncidentId(null); // incident injections are scenario-specific
    setSelectedNodeId(null);
    sim.reset(); // clear the previous preset's log, tick, and debrief state
  };

  const handleToggleMitigation = (id: string) => {
    setMitigationIds((prev) =>
      prev.includes(id as MitigationId)
        ? prev.filter((m) => m !== id)
        : [...prev, id as MitigationId],
    );
    // Re-run the same incident with the same seed after the transform.
    sim.reset();
    if (incident !== null) sim.play();
  };

  return (
    <div {...themeRootProps('cascade')}>
      <SkeletonThemeStyles accent="cascade" />
      <style>{`
        body { margin: 0; background: ${TOKENS.bg}; }
        .skeleton-theme {
          display: grid;
          gap: calc(var(--space-unit) * 2);
          padding: calc(var(--space-unit) * 2.5);
          max-width: 1180px;
          margin: 0 auto;
        }
        .skeleton-theme header h1 { color: var(--surface); font-size: 28px; }
        .skeleton-theme header .sk-muted { color: #b9c9d8; }
        .skeleton-theme header { display: grid; gap: calc(var(--space-unit) * 1); }
      `}</style>
      <header>
        <h1>Cascade — Cloud Outage Training</h1>
        <p className="sk-muted">
          {preset.description} Pick an incident, watch the cascade, then apply
          mitigations and re-run the same incident with the same seed.
        </p>
        {incident !== null ? (
          <p className="sk-panel sk-panel--muted">
            <strong>Incident: {incident.label}.</strong> {incident.summary}
          </p>
        ) : (
          <p className="sk-muted">
            No incident yet — everything is healthy. Inject a failure below to start.
          </p>
        )}
      </header>

      <Controls
        presets={PRESETS.map((p) => ({ id: p.id, label: p.label }))}
        activePresetId={preset.id}
        onSelectPreset={handleSelectPreset}
        injectionButtons={injectionButtons}
        onInject={handleInject}
        onReset={() => {
          setIncidentId(null);
          setMitigationIds([]);
          setSelectedNodeId(null);
          sim.reset();
        }}
      />

      <ToggleGroup
        legend="Mitigations (edit the scenario, then re-run)"
        options={MITIGATIONS.map((m) => ({
          id: m.id,
          label: m.label,
          hint: m.description,
        }))}
        activeIds={[...mitigationIds]}
        onToggle={handleToggleMitigation}
      />

      <div className="sk-layout">
        <GraphCanvas
          scenario={scenario}
          snapshot={sim.snapshot}
          events={sim.eventsUpToTick}
          selectedNodeId={selectedNodeId}
          onSelect={setSelectedNodeId}
          caption="Cascade dependency graph"
        />
        <div className="sk-stack">
          <ScorePanel scores={sim.scoresAtTick} totalNodes={scenario.nodes.length} />
          <NodeInspector
            scenario={scenario}
            snapshot={sim.snapshot}
            events={sim.eventsUpToTick}
            selectedNodeId={selectedNodeId}
            onClose={() => setSelectedNodeId(null)}
          />
        </div>
      </div>

      <Timeline
        tick={sim.tick}
        maxTick={sim.maxTick}
        onScrub={sim.setTick}
        playing={sim.playing}
        onTogglePlay={() => (sim.playing ? sim.pause() : sim.play())}
        speeds={speedOptions}
        speed={sim.speed}
        onSpeedChange={sim.setSpeed}
        markers={markers}
      />

      <EventFeed
        key={`${presetId}-${incidentId ?? 'none'}`}
        events={sim.eventsUpToTick}
        nodeLabels={nodeLabels}
        atEnd={atEnd}
        endSummary={endSummary}
      />

      {comparison !== null ? (
        <section className="sk-panel">
          <h2>Before / after (same incident, same seed)</h2>
          <div className="sk-layout">
            <div className="sk-stack">
              <h3>Before — unmitigated scenario</h3>
              <ScorePanel scores={comparison.before} totalNodes={preset.scenario.nodes.length} />
            </div>
            <div className="sk-stack">
              <h3>After — with your mitigations</h3>
              <ScorePanel scores={comparison.after} totalNodes={scenario.nodes.length} />
            </div>
          </div>
          <p className="sk-muted">
            Resilience moved from {comparison.before.resilience} to{' '}
            {comparison.after.resilience} of 100
            {mitigationIds.length === 0
              ? ' (no mitigations active — toggle some above and watch the re-run).'
              : '.'}
          </p>
        </section>
      ) : null}

      {debrief !== null ? (
        <section className="sk-panel">
          <h2>Debrief</h2>
          {debrief.firstSecondaryFailure !== null ? (
            <>
              <h3>First secondary failure</h3>
              <p>
                <strong>{debrief.firstSecondaryFailure.label}</strong> failed at tick{' '}
                {debrief.firstSecondaryFailure.tick}. Cause:{' '}
                {debrief.firstSecondaryFailure.cause}
              </p>
            </>
          ) : (
            <p className="sk-muted">No secondary failures in this run.</p>
          )}
          {debrief.deepestChain !== null ? (
            <>
              <h3>Deepest cascade chain</h3>
              <p>{debrief.deepestChain.map((n) => n.label).join(' → ')}</p>
            </>
          ) : null}
          {debrief.recommendedMitigation !== null ? (
            <>
              <h3>What would have contained it</h3>
              <p>
                <strong>{debrief.recommendedMitigation.label}</strong> —{' '}
                {debrief.recommendedMitigation.description} {debrief.recommendedMitigation.reason}{' '}
                Resilience with it applied: {debrief.recommendedMitigation.afterScores.resilience}{' '}
                of 100, versus {debrief.scores.resilience} without.
              </p>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
