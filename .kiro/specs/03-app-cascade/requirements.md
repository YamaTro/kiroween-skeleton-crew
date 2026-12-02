# Requirements — 03 App: Cascade (Cloud Outage Training)

> Status: DRAFT prepared before Kiro login (2026-11-30). Implementation is to be
> executed through the Kiro CLI spec workflow after login.
> Category: Kiroween 2026 — Skeleton Crew (app 1 of 2 on the shared skeleton).

## Introduction

Cascade is a browser-based chaos-training app for cloud/DevOps engineers. A
trainee picks a microservice architecture preset, injects an incident
("Retry Storm", "AZ Failure", "Database Failover Loop"), and watches the
Skeleton Core cascade unfold on the Skeleton UI. The goal is training:
recognize blast patterns, then re-run with mitigations (redundancy groups,
looser coupling) to see the resilience score improve.

Cascade contains no simulation logic of its own: scenarios, presets, and
mitigations are data and configuration over specs 01 + 02.

## Requirements

### Requirement 1: Architecture presets

**User story:** As a trainee, I want realistic starter architectures, so I can
start training immediately.

#### Acceptance Criteria

1. THE SYSTEM SHALL ship at least three presets expressed purely as core
   scenarios: "Three-Tier Web", "Event Pipeline", and "Payment Platform",
   each with redundancy groups for multi-AZ components.
2. EACH preset SHALL declare a fixed seed so its reference cascade is
   reproducible.

### Requirement 2: Incident injection

**User story:** As a trainee, I want one-click incidents with recognizable
real-world shapes.

#### Acceptance Criteria

1. THE SYSTEM SHALL offer at least three incidents mapped to core injections:
   "Retry Storm" (degrade an edge-heavy gateway + fail one hot service),
   "AZ Failure" (fail all nodes of one redundancy partition), and
   "Database Failover Loop" (repeated degrade/fail cycle on the primary DB
   node across ticks).
2. WHEN an incident is injected, THE SYSTEM SHALL explain in the event feed,
   in plain language, why each secondary failure happened (from the core log
   causes).

### Requirement 3: Mitigation mode

**User story:** As a trainee, I want to apply mitigations and re-run the same
incident, so I can learn what actually contains a cascade.

#### Acceptance Criteria

1. THE SYSTEM SHALL let the trainee toggle mitigations that only edit
   scenario data: add a redundancy member, reduce an edge coupling
   (circuit breaker), or raise a node's thresholds (bulkhead).
2. WHEN the same incident is re-run after mitigation with the same seed,
   THE SYSTEM SHALL show before/after resilience scores side by side.

### Requirement 4: Training summary

**User story:** As a trainee, I want a short debrief after each run.

#### Acceptance Criteria

1. THE SYSTEM SHALL summarize: first secondary failure and its cause, deepest
   cascade chain, and which mitigation would have contained it (computed from
   the event log).
2. THE SYSTEM SHALL keep all computation client-side; no backend, no external
   API calls.
