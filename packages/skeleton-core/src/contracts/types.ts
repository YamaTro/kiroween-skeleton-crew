/**
 * Public contract of @skeleton/core.
 *
 * Finalization of the design.md contract sketch (sketch was marked
 * "to be finalized in implementation"). Additions the requirements forced:
 *  - `NodeSpec.initialState` (Requirement 1.2 "initial state").
 *  - `SimEvent` is a union; node transitions keep the exact sketch fields,
 *    edge severs need a log entry so snapshots fold from the log alone.
 *  - `Scenario.redundancyFailoverFactor` (Requirement 3.3) and
 *    `Scenario.couplingJitter` (design decision 4, opt-in).
 *  - `ScenarioValidationError`, `Snapshot`, `Scores`, `Simulator` are public
 *    because the factory is the only engine entry point.
 *
 * Any breaking change to the exported types below MUST bump CONTRACT_VERSION.
 */

export const CONTRACT_VERSION = 1;

export type NodeState = 'healthy' | 'degraded' | 'failed';

export interface NodeSpec {
  id: string;
  label: string;
  /** >= 0 weight used for scoring. */
  criticality: number;
  /** Nodes sharing a redundancyGroup id fail over to each other. */
  redundancyGroup?: string;
  /** Healthy-dependency ratio below which the node degrades. */
  degradeThreshold: number;
  /** Healthy-dependency ratio below which the node fails. */
  failThreshold: number;
  /** Initial state at tick 0. Defaults to 'healthy'. */
  initialState?: NodeState;
}

export interface EdgeSpec {
  /** The dependency. */
  from: string;
  /** The dependent. */
  to: string;
  /** Coupling strength in [0, 1]. */
  coupling: number;
  /** Propagation delay in whole ticks, >= 0. */
  delayTicks: number;
}

export interface Scenario {
  id: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  /**
   * Fraction of incoming failure coupling absorbed while a node's redundancy
   * group has at least one healthy member. Default 0.6, in [0, 1].
   */
  redundancyFailoverFactor?: number;
  /**
   * Opt-in deterministic coupling jitter in [0, 1): each scheduled stress
   * arrival samples a factor in [1 - jitter, 1] from the seeded PRNG.
   * Default 0 (no randomness at all).
   */
  couplingJitter?: number;
}

export type Injection =
  | { kind: 'fail-node'; nodeId: string; atTick?: number }
  | { kind: 'degrade-node'; nodeId: string; atTick?: number }
  | { kind: 'sever-edge'; from: string; to: string; atTick?: number };

/** Node state transition, exactly the design.md sketch fields. */
export interface NodeTransitionEvent {
  kind: 'node-transition';
  tick: number;
  nodeId: string;
  from: NodeState;
  to: NodeState;
  /** Human-readable, names the triggering dependency or injection. */
  cause: string;
}

/** An edge severed by an injection; recorded so snapshots fold from the log. */
export interface EdgeSeveredEvent {
  kind: 'edge-severed';
  tick: number;
  from: string;
  to: string;
  cause: string;
}

export type SimEvent = NodeTransitionEvent | EdgeSeveredEvent;

/** Reconstructed state at a tick, a pure fold over the event log. */
export interface Snapshot {
  tick: number;
  nodeStates: Readonly<Record<string, NodeState>>;
  severedEdges: ReadonlyArray<{ from: string; to: string }>;
}

export interface Scores {
  /** Number of nodes that reached 'failed'. */
  blastRadiusCount: number;
  /** Criticality-weighted share of failed nodes, 0..1. */
  blastRadiusWeighted: number;
  /** Tick of the first failure of a non-injected node, or null. */
  firstSecondaryFailureTick: number | null;
  /** Longest chain of failed nodes along dependency edges. */
  cascadeDepth: number;
  /** Resilience score in [0, 100]. */
  resilience: number;
}

export type ScenarioValidationErrorCode =
  | 'duplicate-node-id'
  | 'duplicate-edge'
  | 'unknown-edge-endpoint'
  | 'invalid-coupling'
  | 'invalid-delay'
  | 'invalid-criticality'
  | 'invalid-thresholds'
  | 'invalid-redundancy-failover'
  | 'invalid-coupling-jitter'
  | 'empty-scenario-id'
  | 'invalid-node-id'
  | 'unknown-injection-target';

/** Typed, structured scenario rejection error. */
export class ScenarioValidationError extends Error {
  readonly code: ScenarioValidationErrorCode;
  readonly detail: string;

  constructor(code: ScenarioValidationErrorCode, detail: string) {
    super(`scenario invalid (${code}): ${detail}`);
    this.name = 'ScenarioValidationError';
    this.code = code;
    this.detail = detail;
  }
}

export interface InjectResult {
  /** True when the injection changed state or severed an edge. */
  applied: boolean;
  /** Tick at which the injection took effect. */
  tick: number;
}

/**
 * Handle returned by `createSimulator`. All randomness flows from the seed
 * given at construction; all time is the integer tick.
 */
export interface Simulator {
  /** Current simulation tick. Starts at 0. */
  currentTick(): number;
  /** Advance exactly one tick; returns the events produced by that tick. */
  step(): SimEvent[];
  /** Advance up to `n` ticks; returns the events produced. */
  run(n: number): SimEvent[];
  /**
   * Advance until no pending arrivals or scheduled injections remain, or
   * `maxTicks` is exhausted (default 1000). Returns the events produced.
   */
  runUntilSettled(maxTicks?: number): SimEvent[];
  /** Apply an injection at its atTick, or immediately at the current tick. */
  inject(injection: Injection): InjectResult;
  /** Snapshot for any tick in [0, currentTick], folded from the event log. */
  snapshotAt(tick: number): Snapshot;
  /** The immutable event log so far. */
  eventLog(): readonly SimEvent[];
  /** Canonical JSON serialization of the event log (byte-stable). */
  serializeLog(): string;
  /** Scores computed from the event log only. */
  scores(): Scores;
  /** Return to the initial snapshot: clears the log, rewinds tick to 0. */
  reset(): void;
}
