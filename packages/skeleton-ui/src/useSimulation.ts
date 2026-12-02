import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSimulator,
  type Injection,
  type Scenario,
  type Scores,
  type SimEvent,
  type Simulator,
  type Snapshot,
} from '@skeleton/core';

/** Distributive Omit so a union stays a union of narrow members. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** An injection applied immediately (at the tick the user clicked). */
export type ImmediateInjection = DistributiveOmit<Injection, 'atTick'>;

/** Playback speeds, in milliseconds per tick. */
export const SPEEDS = [600, 300, 150] as const;

export interface ScheduledInjection {
  injection: ImmediateInjection;
  atTick: number;
}

export interface UseSimulationResult {
  /** Displayed tick (the UI's only simulation-adjacent state). */
  tick: number;
  /** Last tick reachable in the current (fully settled) run. */
  maxTick: number;
  playing: boolean;
  speed: number;
  /** Snapshot for the displayed tick — rendering is a pure function of it. */
  snapshot: Snapshot;
  /** Full event log of the settled run. */
  events: readonly SimEvent[];
  /** Events at or before the displayed tick (what the feed shows). */
  eventsUpToTick: readonly SimEvent[];
  /** Scores for the full settled run. */
  finalScores: Scores;
  /** Scores as of the displayed tick (deterministic prefix re-run). */
  scoresAtTick: Scores;
  /** All injections in force (preset-scheduled and user-applied), with ticks. */
  appliedInjections: readonly ScheduledInjection[];
  injectNow: (injection: ImmediateInjection) => void;
  /**
   * Apply a list of injections as one action (an incident): members with an
   * `atTick` keep it (scheduled), the rest apply at the current displayed
   * tick. The settled run is rebuilt deterministically.
   */
  applyInjections: (injections: readonly Injection[]) => void;
  setTick: (tick: number) => void;
  play: () => void;
  pause: () => void;
  setSpeed: (ms: number) => void;
  reset: () => void;
}

/**
 * Drives a core simulator for presentation.
 *
 * The core is deterministic, so the UI model is: build the FULL settled run
 * (scenario + seed + injections) once per injection/preset change, keep the
 * event log, and let `tick` select what is displayed. Scrubbing renders
 * `snapshotAt(tick)` (a fold over the log — no re-simulation drift) and
 * scores for a tick come from a deterministic prefix re-run, which by the
 * determinism property reproduces exactly the same log prefix.
 */
export function useSimulation(
  scenario: Scenario,
  seed: number,
  presetInjections: readonly Injection[] = [],
): UseSimulationResult {
  const [injections, setInjections] = useState<readonly ScheduledInjection[]>([]);
  const [tick, setTickState] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeedState] = useState<number>(300);
  const [generation, setGeneration] = useState(0);

  // Rebuild whenever scenario, seed, injections, or a reset changes.
  const simulator = useMemo<Simulator>(() => {
    const scheduled: Injection[] = [
      ...presetInjections,
      ...injections.map(({ injection, atTick }) => ({ ...injection, atTick } as Injection)),
    ];
    const sim = createSimulator(scenario, seed, scheduled);
    sim.runUntilSettled();
    return sim;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario, seed, injections, generation, presetInjections]);

  const maxTick = simulator.currentTick();

  // Score-prefix cache, invalidated by the same rebuilds.
  const scoreCache = useRef<Map<number, Scores>>(new Map());
  useEffect(() => {
    scoreCache.current = new Map();
  }, [scenario, seed, injections, generation, presetInjections]);

  const scoresAtTick = useMemo<Scores>(() => {
    const t = Math.min(tick, maxTick);
    const cached = scoreCache.current.get(t);
    if (cached) return cached;
    const scratch = createSimulator(
      scenario,
      seed,
      presetInjections.concat(
        injections.map((s) => ({ ...s.injection, atTick: s.atTick } as Injection)),
      ),
    );
    scratch.run(t);
    const scores = scratch.scores();
    scoreCache.current.set(t, scores);
    return scores;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario, seed, injections, generation, tick, maxTick]);

  const setTick = useCallback((t: number) => {
    setPlaying(false);
    setTickState(Math.max(0, Math.min(t, maxTick)));
    // maxTick captured stale; clamped again below via effect is unnecessary
    // because maxTick only grows with injections and tick is re-clamped on
    // injection (see injectNow).
  }, [maxTick]);

  // Playback: a timer that advances the displayed tick. Timers only advance
  // presentation; they never influence simulation results (the log is fixed).
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTickState((prev) => {
        if (prev >= maxTick) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speed);
    return () => window.clearInterval(id);
  }, [playing, speed, maxTick]);

  const play = useCallback(() => {
    if (tick >= maxTick) setTickState(0);
    setPlaying(true);
  }, [tick, maxTick]);
  const pause = useCallback(() => setPlaying(false), []);
  const setSpeed = useCallback((ms: number) => setSpeedState(ms), []);

  const injectNow = useCallback(
    (injection: ImmediateInjection) => {
      const at = Math.min(tick, maxTick);
      setInjections((prev) => [...prev, { injection, atTick: at }]);
      // tick stays at the injection point so the user watches it ripple.
    },
    [tick, maxTick],
  );

  const applyInjections = useCallback(
    (injectionList: readonly Injection[]) => {
      const at = Math.min(tick, maxTick);
      setInjections((prev) => [
        ...prev,
        ...injectionList.map((inj) => {
          if (inj.atTick !== undefined) {
            const { atTick, ...rest } = inj;
            return { injection: rest as ImmediateInjection, atTick };
          }
          return { injection: inj as ImmediateInjection, atTick: at };
        }),
      ]);
    },
    [tick, maxTick],
  );

  const reset = useCallback(() => {
    setPlaying(false);
    setInjections([]);
    setTickState(0);
    setGeneration((g) => g + 1);
  }, []);

  const events = simulator.eventLog();
  const eventsUpToTick = useMemo(
    () => events.filter((e) => e.tick <= Math.min(tick, maxTick)),
    [events, tick, maxTick],
  );

  const appliedInjections = useMemo<readonly ScheduledInjection[]>(() => {
    const fromPreset: ScheduledInjection[] = presetInjections.map((inj) => {
      const { atTick, ...rest } = inj;
      return { injection: rest, atTick: atTick ?? 0 };
    });
    return [...fromPreset, ...injections];
  }, [presetInjections, injections]);

  const snapshot = useMemo(
    () => simulator.snapshotAt(Math.min(tick, maxTick)),
    [simulator, tick, maxTick],
  );

  return {
    tick: Math.min(tick, maxTick),
    maxTick,
    playing,
    speed,
    snapshot,
    events,
    eventsUpToTick,
    finalScores: simulator.scores(),
    scoresAtTick,
    appliedInjections,
    injectNow,
    applyInjections,
    setTick,
    play,
    pause,
    setSpeed,
    reset,
  };
}
