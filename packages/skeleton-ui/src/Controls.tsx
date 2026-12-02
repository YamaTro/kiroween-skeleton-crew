import type { Injection } from '@skeleton/core';
import type { ImmediateInjection } from './useSimulation.js';

export interface PresetOption {
  id: string;
  label: string;
}

/**
 * A one-click injection button. The simple form carries a single immediate
 * injection; an *incident* (a named list of core injections, some of them
 * scheduled at fixed ticks) uses `injections`. Exactly one of the two is
 * provided; buttons dispatch the resolved list via `onInject`.
 */
export interface InjectionButtonOption {
  id: string;
  label: string;
  /** A single immediate injection (simple single-shot form). */
  injection?: ImmediateInjection;
  /** An incident: a list of core injections; scheduled ones carry atTick. */
  injections?: readonly Injection[];
}

export interface ControlsProps {
  presets: readonly PresetOption[];
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  injectionButtons: readonly InjectionButtonOption[];
  /** Receives the resolved injection list for the clicked button. */
  onInject: (injections: readonly Injection[]) => void;
  onReset: () => void;
}

function resolve(option: InjectionButtonOption): readonly Injection[] {
  if (option.injections !== undefined) return option.injections;
  if (option.injection !== undefined) return [option.injection];
  return [];
}

/**
 * Scenario and injection controls. Preset choices and one-click injection
 * buttons are supplied by the host app; this component only renders and
 * dispatches. Buttons are 40x40+ targets, keyboard operable, and selected
 * state is conveyed by aria-pressed (not color alone).
 */
export function Controls({
  presets,
  activePresetId,
  onSelectPreset,
  injectionButtons,
  onInject,
  onReset,
}: ControlsProps): JSX.Element {
  return (
    <div className="sk-stack">
      <fieldset className="sk-panel sk-panel--muted">
        <legend>Scenario preset</legend>
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            className="sk-btn"
            aria-pressed={p.id === activePresetId}
            onClick={() => onSelectPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
      </fieldset>
      <fieldset className="sk-panel sk-panel--muted">
        <legend>Inject failure</legend>
        {injectionButtons.map((b) => (
          <button
            key={b.id}
            type="button"
            className="sk-btn"
            onClick={() => onInject(resolve(b))}
          >
            {b.label}
          </button>
        ))}
        <button type="button" className="sk-btn" onClick={onReset}>
          Reset
        </button>
      </fieldset>
    </div>
  );
}
