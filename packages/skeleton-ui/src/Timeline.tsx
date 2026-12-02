export interface TimelineMarker {
  tick: number;
  label: string;
  kind: 'injection' | 'first-secondary-failure';
}

export interface TimelineProps {
  tick: number;
  maxTick: number;
  onScrub: (tick: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  speeds: readonly { ms: number; label: string }[];
  speed: number;
  onSpeedChange: (ms: number) => void;
  markers: readonly TimelineMarker[];
}

function percent(tick: number, maxTick: number): string {
  if (maxTick <= 0) return '0%';
  return `${Math.round((Math.min(tick, maxTick) / maxTick) * 100)}%`;
}

/**
 * Playback and timeline: play/pause, speed control, and a scrubber bound to
 * the core's snapshot-for-tick API (the parent clamps and re-renders from
 * `snapshotAt`). Injection points and the first secondary failure are
 * marked; all controls are keyboard operable (native input/button/select).
 */
export function Timeline({
  tick,
  maxTick,
  onScrub,
  playing,
  onTogglePlay,
  speeds,
  speed,
  onSpeedChange,
  markers,
}: TimelineProps): JSX.Element {
  const clamped = Math.min(tick, maxTick);
  return (
    <div className="sk-panel">
      <div className="sk-timeline-controls">
        <button
          type="button"
          className="sk-btn"
          onClick={onTogglePlay}
          aria-pressed={playing}
          aria-label={playing ? 'Pause playback' : 'Play playback'}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <label>
          <span className="sk-muted">Speed</span>{' '}
          <select
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            aria-label="Playback speed"
          >
            {speeds.map((s) => (
              <option key={s.ms} value={s.ms}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <span className="sk-mono" aria-live="polite">
          tick {clamped} / {maxTick}
        </span>
      </div>
      <div className="sk-timeline-track" aria-hidden="true">
        {markers.map((m) => (
          <span
            key={`${m.kind}-${m.tick}-${m.label}`}
            className={m.kind === 'first-secondary-failure' ? 'sk-marker sk-marker--failure' : 'sk-marker'}
            style={{ left: percent(m.tick, maxTick) }}
          />
        ))}
      </div>
      <input
        className="sk-scrubber"
        type="range"
        min={0}
        max={maxTick}
        step={1}
        value={clamped}
        onChange={(e) => onScrub(Number(e.target.value))}
        aria-label="Timeline tick"
        aria-valuetext={`${clamped} of ${maxTick} ticks`}
      />
      <ul className="sk-visually-hidden">
        {markers.map((m) => (
          <li key={`sr-${m.kind}-${m.tick}`}>{`${m.label} at tick ${m.tick}`}</li>
        ))}
      </ul>
    </div>
  );
}
