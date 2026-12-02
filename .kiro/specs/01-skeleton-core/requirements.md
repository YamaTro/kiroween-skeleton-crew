# Requirements — 01 Skeleton Core (Causal Failure Simulation Engine)

> Status: DRAFT prepared before Kiro login (2026-11-30). Implementation is to be
> executed through the Kiro CLI spec workflow after login; this document is the
> input to that workflow, not a record of completed implementation.

## Introduction

The Skeleton Core is a framework-agnostic, deterministic simulation engine that
models cascading failures on a directed dependency graph. It is the shared
"skeleton" for two applications (Cascade and Lifeline, specs 03 and 04). The
core knows nothing about clouds or disasters: it only knows nodes, dependency
edges, failure injection, propagation rules, and a replayable event timeline.

## Glossary

- **Node**: a unit that can be healthy, degraded, or failed (a service, a
  substation, a hospital, …). Domain meaning is assigned by the apps, never by
  the core.
- **Edge**: a directed dependency `A -> B` meaning "B depends on A", carrying a
  coupling strength and a propagation delay in ticks.
- **Tick**: one fixed simulation step. All propagation is computed per tick.
- **Injection**: an externally triggered failure or degradation applied to a
  node or edge at a chosen tick.
- **Event Log**: the ordered, immutable record of every state transition; the
  single source of truth for replay and scoring.
- **Contract**: the exported TypeScript types of this package. Apps may only
  consume the core through the contract.

## Requirements

### Requirement 1: Graph model

**User story:** As an app developer, I want to declare nodes and dependency
edges as plain data, so that I can build a domain scenario without writing
simulation code.

#### Acceptance Criteria

1. WHEN a scenario is loaded, THE SYSTEM SHALL validate that every edge
   endpoint refers to an existing node and reject the scenario with a typed
   error otherwise.
2. THE SYSTEM SHALL support node attributes: id, label, criticality weight,
   redundancy group, and initial state.
3. THE SYSTEM SHALL support edge attributes: coupling strength in [0, 1] and
   propagation delay in whole ticks (>= 0).

### Requirement 2: Deterministic simulation

**User story:** As a reviewer, I want the same scenario plus the same seed to
always produce the identical event log, so that results are reproducible and
testable.

#### Acceptance Criteria

1. THE SYSTEM SHALL obtain all randomness from a seeded PRNG passed at
   construction; it SHALL NOT call `Math.random`, `Date.now`, or any ambient
   entropy source.
2. WHEN a simulation runs twice with identical scenario, injections, and seed,
   THE SYSTEM SHALL produce byte-identical serialized event logs.
3. THE SYSTEM SHALL advance in fixed ticks; no wall-clock time SHALL influence
   propagation.

### Requirement 3: Failure propagation

**User story:** As a trainee, I want a single injected failure to ripple
through dependents realistically, so that I can observe chain reactions.

#### Acceptance Criteria

1. WHEN a node fails, THE SYSTEM SHALL schedule degradation checks on its
   dependents after each edge's propagation delay.
2. WHEN a node's healthy-dependency ratio falls below its resilience
   threshold, THE SYSTEM SHALL transition it to degraded, and to failed when
   the ratio falls below its failure threshold.
3. IF a node belongs to a redundancy group with at least one healthy member,
   THEN THE SYSTEM SHALL reduce the effective coupling of its incoming failure
   propagation by the group failover factor.
4. THE SYSTEM SHALL record every transition (node, from-state, to-state, tick,
   cause) in the event log.

### Requirement 4: Injection and replay

**User story:** As a trainee, I want to inject failures at chosen moments and
scrub the resulting timeline back and forth.

#### Acceptance Criteria

1. THE SYSTEM SHALL accept injections (node failure, node degradation, edge
   sever) scheduled at a tick or applied immediately at the current tick.
2. THE SYSTEM SHALL expose a state snapshot for any tick in [0, currentTick]
   reconstructed from the event log, without re-running propagation.
3. WHEN the simulation is reset, THE SYSTEM SHALL return to the initial
   snapshot and clear the event log.

### Requirement 5: Scoring

**User story:** As a trainee, I want a resilience score that summarizes how
badly the cascade went, so that I can compare runs and presets.

#### Acceptance Criteria

1. THE SYSTEM SHALL compute: blast radius (count and weighted share of failed
   nodes), time-to-first-secondary-failure, deepest cascade depth, and a
   resilience score in [0, 100] derived deterministically from the event log.
2. THE SYSTEM SHALL compute all scores from the event log only, so any replay
   of the same log yields the same scores.

### Requirement 6: Contract discipline

**User story:** As a maintainer, I want the core's public contract to be
explicit and versioned, so that two apps can evolve against it safely.

#### Acceptance Criteria

1. THE SYSTEM SHALL export all public types from a single `contracts` entry
   point; internal modules SHALL NOT be imported by apps.
2. THE SYSTEM SHALL carry a `CONTRACT_VERSION` constant; any breaking change
   to exported types SHALL increment it (enforced by the Contract Drift Guard
   hook design, see `.kiro/hooks/contract-drift-guard.md`).
