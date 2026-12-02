# Skeleton Crew — One Skeleton, Two Worlds

**Kiroween 2026 · Category: Skeleton Crew**

A single deterministic **causal-failure simulation skeleton** — a dependency
graph, a cascading-failure engine, and a shared simulation UI — with two
completely different applications built on top of it:

| App | Domain | What it does |
|---|---|---|
| **Cascade** (`apps/cascade`) | Cloud / DevOps | Outage training: inject a "Retry Storm", an AZ failure, or a database failover loop into a microservice architecture and watch the chain reaction — then apply mitigations and re-run the same incident to see what actually contains a cascade. |
| **Lifeline** (`apps/lifeline`) | Disaster resilience | City infrastructure: inject an "M7.0 Earthquake + Blackout" or a river flood into the power / water / hospital / transport / telecom web and see which lifelines fall, in what order — and which preparedness measures would have saved them. |

The two apps share **zero domain concepts**. Everything domain-specific is
data (scenarios, injections, transforms, labels) inside each app folder; all
simulation, scoring, layout, and rendering live in the skeleton.

## The skeleton

- `packages/skeleton-core` (`@skeleton/core`) — pure-TypeScript engine:
  validated dependency graphs, fixed-tick failure propagation with redundancy
  failover, an event-sourced timeline (any tick can be replayed exactly), and
  resilience scoring computed from the event log only. Fully deterministic:
  same scenario + same injections + same seed → byte-identical event log.
- `packages/skeleton-ui` (`@skeleton/ui`) — shared React/SVG interface:
  graph canvas, timeline scrubber, event feed, node inspector, score panel.
  Themed exclusively through shared design tokens ("bone & blueprint").

Layering is enforced, not just documented: apps may consume the core only
through its public contract, and a **Contract Drift Guard** hook runs both
apps' contract tests whenever the contract changes.

## Repository layout

```
.kiro/            # How this was built with Kiro: specs, steering, hooks, agents
packages/
  skeleton-core/  # the engine
  skeleton-ui/    # the shared interface
apps/
  cascade/        # app 1 — cloud outage training
  lifeline/       # app 2 — disaster infrastructure resilience
```

## How Kiro was used

<!-- To be completed during the build (submission write-up):
     spec-driven development with the layered specs in .kiro/specs,
     steering rules in .kiro/steering, the custom agents in .kiro/agents,
     and the hooks designed in .kiro/hooks. -->

- **Specs** (`.kiro/specs/`): layered 01 skeleton-core → 02 skeleton-ui →
  03 app-cascade → 04 app-lifeline, each with requirements / design / tasks.
- **Steering** (`.kiro/steering/`): no reverse dependencies, determinism
  (seeded PRNG only), shared design tokens, WCAG 2.2 AA accessibility.
- **Custom agents** (`.kiro/agents/`): `skeleton-architect`,
  `domain-scaffolder`, `contract-auditor`.
- **Hooks** (`.kiro/hooks/`): Contract Drift Guard, Determinism Guard,
  Spec-Task Sync.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build        # static builds of both apps
```

No backend, no external APIs, no user data: both apps are static sites.

## Disclosure

Created new for Kiroween 2026 during the submission window (from 2026-10-30 PT).
Built with Kiro CLI using spec-driven development. Frameworks/libraries:
TypeScript, React, Vite, Vitest (see package.json files for exact versions
once installed).

## License

MIT — see [LICENSE](LICENSE).
