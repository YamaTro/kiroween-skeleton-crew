# Lifeline — Disaster Infrastructure Resilience

App 2 of 2 on the shared skeleton (Kiroween 2026, Skeleton Crew).

A city's lifelines — power, water, hospitals, transport, telecom — depend on
each other. Inject **M7.0 Earthquake + Blackout** or **River Flood** and see
which lifelines fall, in what order, and why. Then toggle preparedness
measures (hospital generators, elevated pumps, mutual-aid links) and re-run
the same disaster with the same seed to see which lifelines are saved.

Lifeline contains no simulation logic: presets, disasters, preparedness
measures, and plain-language impact texts are data over `@skeleton/core` +
`@skeleton/ui` — the same skeleton that powers Cascade's cloud outages.

- Spec: `.kiro/specs/04-app-lifeline/`

> Implementation status: to be implemented via the Kiro CLI spec workflow
> (spec 04) after Kiro login. This folder currently holds only the package
> manifest and this note.
