# Requirements — 04 App: Lifeline (Disaster Infrastructure Resilience)

> Status: DRAFT prepared before Kiro login (2026-11-30). Implementation is to be
> executed through the Kiro CLI spec workflow after login.
> Category: Kiroween 2026 — Skeleton Crew (app 2 of 2 on the shared skeleton).

## Introduction

Lifeline applies the same skeleton (specs 01 + 02) to a completely different
domain: the resilience of a city's critical infrastructure in a disaster.
Nodes are power, water, hospitals, transport, and telecom; edges are the real
dependencies between them (a hospital depends on power and water; pumps depend
on power; telecom depends on power). A trainee — or a curious citizen —
injects "M7.0 Earthquake + Blackout" or "River Flood" and sees which lifelines
fall, in what order, and what backup (redundancy groups: generators, mutual
aid, water trucks) would have kept them alive.

The motivation is personal and local: Japan lives with earthquake risk, and
understanding infrastructure interdependence is a practical civic skill.
Lifeline contains no simulation logic of its own.

## Requirements

### Requirement 1: City presets

**User story:** As a user, I want a plausible city infrastructure graph out of
the box.

#### Acceptance Criteria

1. THE SYSTEM SHALL ship at least two presets expressed purely as core
   scenarios: "Coastal City" (power grid, waterworks, 2 hospitals, rail,
   telecom) and "River Town" (flood-oriented dependencies), each with fixed
   seeds.
2. EACH preset SHALL model cross-domain dependencies (e.g. water pumps depend
   on power; hospital depends on power + water + road access).

### Requirement 2: Disaster injection

**User story:** As a user, I want one-click disaster scenarios.

#### Acceptance Criteria

1. THE SYSTEM SHALL offer at least two disasters mapped to core injections:
   "M7.0 Earthquake + Blackout" (fail grid nodes, degrade transport) and
   "River Flood" (fail riverside water/pump nodes, sever road edges).
2. WHEN a disaster is injected, THE SYSTEM SHALL narrate the cascade in plain
   language in the event feed (from the core log causes).

### Requirement 3: Preparedness mode

**User story:** As a user, I want to test preparedness measures and see
whether the city survives the same disaster.

#### Acceptance Criteria

1. THE SYSTEM SHALL let the user toggle preparedness measures that only edit
   scenario data: hospital generators (redundancy group), elevated pumps
   (higher thresholds), mutual-aid links (new edges from a neighbouring city).
2. WHEN the same disaster is re-run with the same seed, THE SYSTEM SHALL show
   before/after resilience scores and which lifelines were saved.

### Requirement 4: Plain-language impact view

**User story:** As a non-engineer, I want to understand what a cascade means
for daily life.

#### Acceptance Criteria

1. THE SYSTEM SHALL translate failed nodes into plain-language impacts
   (e.g. "Hospital B is on backup power only", "Water supply stopped in the
   north district") via per-node impact text supplied as app data.
2. THE SYSTEM SHALL keep all computation client-side; no backend, no external
   API calls, no real personal or municipal data.
