---
inclusion: always
---

# Structure Steering

> Draft prepared before Kiro login (2026-11-30).

```
.
├── .kiro/
│   ├── specs/       # layered specs: 01 core -> 02 ui -> 03 cascade -> 04 lifeline
│   ├── steering/    # this directory
│   ├── hooks/       # hook designs (contract drift guard, determinism guard, ...)
│   └── agents/      # custom agent definitions (architect, scaffolder, auditor)
├── packages/
│   ├── skeleton-core/   # @skeleton/core — deterministic cascade engine
│   └── skeleton-ui/     # @skeleton/ui — shared simulation UI
└── apps/
    ├── cascade/         # cloud outage training (Skeleton Crew app 1)
    └── lifeline/        # disaster infrastructure resilience (Skeleton Crew app 2)
```

Rules:

- Specs are implemented in numeric order; a later spec may not invent
  behavior that belongs to an earlier layer.
- New domain apps go under `apps/<name>/` and are scaffolded by the
  `domain-scaffolder` agent definition; they start from the Cascade/Lifeline
  shape (presets / injections / transforms / labels / contract test).
- Tests live in each package's `test/` directory and run from the repo root.
