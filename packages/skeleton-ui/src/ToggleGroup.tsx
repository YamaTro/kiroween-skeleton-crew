export interface ToggleOption {
  id: string;
  label: string;
  /** Optional short explanation rendered after the label. */
  hint?: string;
}

export interface ToggleGroupProps {
  /** Fieldset legend, e.g. "Mitigations". */
  legend: string;
  options: readonly ToggleOption[];
  /** Currently active option ids. */
  activeIds: readonly string[];
  onToggle: (id: string) => void;
}

/**
 * A generic toggle group for host-app option sets (e.g. scenario
 * transforms such as mitigations). Options are domain-free data; only
 * their ids and labels are known here. Active state is conveyed by
 * aria-pressed (shape of the pressed button), never color alone, and
 * every button is a 40x40+ keyboard-operable target.
 */
export function ToggleGroup({
  legend,
  options,
  activeIds,
  onToggle,
}: ToggleGroupProps): JSX.Element {
  return (
    <fieldset className="sk-panel sk-panel--muted">
      <legend>{legend}</legend>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className="sk-btn"
          aria-pressed={activeIds.includes(o.id)}
          aria-label={o.hint ? `${o.label} — ${o.hint}` : o.label}
          title={o.hint}
          onClick={() => onToggle(o.id)}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}
