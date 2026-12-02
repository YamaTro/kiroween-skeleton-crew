import { useMemo, useState } from 'react';
import type { Injection, Scenario } from '@skeleton/core';
import { Controls, type InjectionButtonOption, type PresetOption } from './Controls.js';
import { EventFeed } from './EventFeed.js';
import { GraphCanvas } from './GraphCanvas.js';
import { NodeInspector } from './NodeInspector.js';
import { ScorePanel } from './ScorePanel.js';
import { Timeline, type TimelineMarker } from './Timeline.js';
import { SkeletonThemeStyles, themeRootProps } from './theme.js';
import { SPEEDS, useSimulation } from './useSimulation.js';
import type { AccentName } from './tokens.js';

const EMPTY_SCENARIO: Scenario = { id: 'empty', nodes: [], edges: [] };

export interface SimulationPreset {
  id: string;
  label: string;
  scenario: Scenario;
  seed: number;
  /** Injections the preset schedules on its own timeline (with atTick). */
  injections?: readonly Injection[];
}

export interface SimulationViewProps {
  title: string;
  subtitle?: string;
  accent: AccentName;
  presets: readonly SimulationPreset[];
  injectionButtons: readonly InjectionButtonOption[];
}

/**
 * The composed, host-app-facing view: preset picker + one-click injections,
 * animated graph, timeline, event feed, inspector, and score panel, all
 * driven by one `useSimulation` instance. The host app supplies domain data
 * (scenario, injections, labels) and the accent — no simulation or rendering
 * logic lives in the app.
 */
export function SimulationView({
  title,
  subtitle,
  accent,
  presets,
  injectionButtons,
}: SimulationViewProps): JSX.Element {
  const [activePresetId, setActivePresetId] = useState(presets[0]?.id ?? '');
  const activePreset = presets.find((p) => p.id === activePresetId) ?? presets[0];
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const sim = useSimulation(
    activePreset?.scenario ?? EMPTY_SCENARIO,
    activePreset?.seed ?? 0,
    activePreset?.injections ?? [],
  );

  if (!activePreset) {
    return (
      <div {...themeRootProps(accent)}>
        <SkeletonThemeStyles accent={accent} />
        <p>No presets configured.</p>
      </div>
    );
  }

  const nodeLabels = useMemo(() => {
    const m = new Map<string, string>();
    for (const n of activePreset.scenario.nodes) m.set(n.id, n.label);
    return m;
  }, [activePreset]);

  const markers = useMemo<TimelineMarker[]>(() => {
    const out: TimelineMarker[] = sim.appliedInjections.map((a) => ({
      tick: a.atTick,
      label: `Injection: ${
        a.injection.kind === 'fail-node'
          ? `fail ${nodeLabels.get(a.injection.nodeId) ?? a.injection.nodeId}`
          : a.injection.kind === 'degrade-node'
            ? `degrade ${nodeLabels.get(a.injection.nodeId) ?? a.injection.nodeId}`
            : `sever ${a.injection.from} to ${a.injection.to}`
      }`,
      kind: 'injection',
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

  const presetOptions: PresetOption[] = presets.map((p) => ({ id: p.id, label: p.label }));

  const handleInject = (injections: readonly Injection[]) => {
    sim.applyInjections(injections);
    sim.play();
  };

  return (
    <div {...themeRootProps(accent)}>
      <SkeletonThemeStyles accent={accent} />
      <header>
        <h1>{title}</h1>
        {subtitle ? <p className="sk-muted">{subtitle}</p> : null}
      </header>
      <Controls
        presets={presetOptions}
        activePresetId={activePreset.id}
        onSelectPreset={(id) => {
          setActivePresetId(id);
          setSelectedNodeId(null);
        }}
        injectionButtons={injectionButtons}
        onInject={handleInject}
        onReset={sim.reset}
      />
      <div className="sk-layout">
        <GraphCanvas
          scenario={activePreset.scenario}
          snapshot={sim.snapshot}
          events={sim.eventsUpToTick}
          selectedNodeId={selectedNodeId}
          onSelect={setSelectedNodeId}
          caption={`${title} dependency graph`}
        />
        <div className="sk-stack">
          <ScorePanel scores={sim.scoresAtTick} totalNodes={activePreset.scenario.nodes.length} />
          <NodeInspector
            scenario={activePreset.scenario}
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
        events={sim.eventsUpToTick}
        nodeLabels={nodeLabels}
        atEnd={atEnd}
        endSummary={endSummary}
      />
    </div>
  );
}
