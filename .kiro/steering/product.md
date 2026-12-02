---
inclusion: always
---

# Product Steering — Skeleton Crew: Cascade & Lifeline

> Draft prepared before Kiro login (2026-11-30). This file steers Kiro during
> the post-login build; it describes intent, not completed work.

## What this is

One deterministic causal-failure simulation skeleton (dependency graph +
cascade engine + shared UI) with two different applications built on it:

- **Cascade** — cloud outage / DevOps incident training.
- **Lifeline** — disaster infrastructure resilience for a city.

Built for **Kiroween 2026, category: Skeleton Crew**. The skeleton is the
product: both apps must remain thin data/configuration layers over it.

## Non-negotiables

- The skeleton (core + UI) contains zero domain concepts. "Service",
  "hospital", "earthquake" live only inside the app folders.
- Everything runs client-side as static sites. No backend, no external APIs,
  no analytics, no user data.
- Every demo path must reach a visible cascade within 30 seconds of page load:
  preset -> one-click injection -> animated chain reaction -> score.
- All user-facing text is English.
