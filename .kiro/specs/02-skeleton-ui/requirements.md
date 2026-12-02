# Requirements — 02 Skeleton UI (Shared Simulation Interface)

> Status: DRAFT prepared before Kiro login (2026-11-30). Implementation is to be
> executed through the Kiro CLI spec workflow after login.

## Introduction

The Skeleton UI is the shared presentation layer over the Skeleton Core:
a graph canvas, playback controls, a timeline scrubber, an event feed, and a
node inspector. Both apps (Cascade, Lifeline) render their domain through
these components, re-skinning them only via shared design tokens
(`.kiro/steering/design-tokens.md`). The UI consumes the core exclusively
through its public contract.

## Requirements

### Requirement 1: Graph canvas

**User story:** As a trainee, I want to see the dependency graph animate as a
failure cascades, so that I understand the chain reaction at a glance.

#### Acceptance Criteria

1. THE SYSTEM SHALL render nodes and directed edges as SVG, colored by node
   state using design tokens (never color alone: state is also encoded by
   icon/shape, per accessibility steering).
2. WHEN a node transitions state, THE SYSTEM SHALL animate the transition and
   pulse the edges along which stress is travelling.
3. THE SYSTEM SHALL lay out graphs of up to 60 nodes readably without manual
   positioning (layered layout by dependency depth).

### Requirement 2: Playback and timeline

**User story:** As a trainee, I want to play, pause, and scrub the cascade
timeline, so that I can inspect the exact moment a secondary failure started.

#### Acceptance Criteria

1. THE SYSTEM SHALL provide play/pause, speed control, and a scrubber bound
   to the core's snapshot-for-tick API.
2. WHEN the user scrubs, THE SYSTEM SHALL render exactly the snapshot for the
   selected tick (no re-simulation drift).
3. THE SYSTEM SHALL mark injection points and first-secondary-failure on the
   timeline.

### Requirement 3: Event feed and inspector

**User story:** As a trainee, I want a readable feed of "what fell, when, and
why", plus details per node.

#### Acceptance Criteria

1. THE SYSTEM SHALL list events from the core event log in tick order with
   the recorded cause.
2. WHEN a node is selected (click or keyboard), THE SYSTEM SHALL show its
   state history, its dependencies/dependents, and its thresholds.
3. THE SYSTEM SHALL announce new failures via an `aria-live` region (see
   accessibility steering).

### Requirement 4: Scenario and injection controls

**User story:** As a trainee, I want to pick a preset and inject a failure
with one click, so that a demo reaches the cascade in under 30 seconds.

#### Acceptance Criteria

1. THE SYSTEM SHALL render preset choices supplied by the host app and apply
   a preset (scenario + seed) in one action.
2. THE SYSTEM SHALL offer one-click injection buttons supplied by the host
   app (e.g. "Retry Storm", "M7.0 Earthquake") mapped to core injections.
3. THE SYSTEM SHALL display the core resilience score and its components,
   updating as the timeline is scrubbed.

### Requirement 5: Token-only theming

**User story:** As a maintainer, I want both apps to share one visual system,
so the "one skeleton, two worlds" story is visible.

#### Acceptance Criteria

1. THE SYSTEM SHALL read every color, spacing, and typography value from the
   shared design tokens; components SHALL NOT hard-code visual values.
2. THE SYSTEM SHALL support the shared "bone & blueprint" theme (light
   blueprint grid, bone-white surfaces, ink text) with per-app accent token
   overrides only.
