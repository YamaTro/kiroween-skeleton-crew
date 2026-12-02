# Hook Design — Determinism Guard

> Status: DESIGN DRAFT prepared before Kiro login (2026-11-30). To be wired up
> in Kiro after login and verified against Kiro CLI 3.7.1. Not yet active.

## Purpose

Determinism (seeded PRNG, no ambient time, log-only scoring) is a correctness
requirement of the skeleton (see `.kiro/steering/determinism.md`). This hook
catches violations at the moment they are introduced.

## Trigger

- Event: file edit / file create under `packages/skeleton-core/src/**`.

## Action

```bash
# 1) banned ambient sources in core source
! grep -rnE 'Math\.random|Date\.now|performance\.now' packages/skeleton-core/src --include='*.ts'
# 2) determinism property tests + core unit tests
npx vitest run packages/skeleton-core/test
```

## Behavior

- Any grep hit: report the file/line and the steering rule it breaks; the
  change is not accepted until the ambient source is replaced by the seeded
  PRNG or tick time.
- Any test failure: report which property failed (identical-log check,
  ordering check, scoring-from-log check).
- The hook never edits code itself.
