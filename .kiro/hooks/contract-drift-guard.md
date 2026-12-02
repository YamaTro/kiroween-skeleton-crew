# Hook Design — Contract Drift Guard

> Status: DESIGN DRAFT prepared before Kiro login (2026-11-30). The hook is to
> be wired up in Kiro (agent hook configuration) after login and verified
> against the installed Kiro CLI version (3.7.1). Not yet active.

## Purpose

The skeleton's value is its contract. If `skeleton-core`'s exported types
change silently, Cascade and Lifeline drift apart and the "one skeleton, two
apps" claim breaks. This hook makes every contract change run both apps'
contract tests immediately, in the same working session that caused it.

## Trigger

- Event: file edit / file create under:
  - `packages/skeleton-core/src/contracts/**`
  - `packages/skeleton-core/src/index.ts` (export surface)
- (In Kiro agent-hook terms: a `postToolUse` hook matched on the file-edit
  tools, filtered by the paths above. Exact matcher syntax to be confirmed
  against Kiro CLI 3.7.1 after login.)

## Action

Run, from the repo root:

```bash
npm run typecheck \
  && npx vitest run apps/cascade/test/contract.test.ts \
                    apps/lifeline/test/contract.test.ts \
                    packages/skeleton-ui/test/contract-ui.test.tsx
```

## Behavior

- All green: report one line — "Contract OK for both apps (CONTRACT_VERSION=n)".
- Any failure: stop further edits in the session, surface the failing app and
  the exact type mismatch, and remind the operator of the steering rule:
  either revert the contract change, or bump `CONTRACT_VERSION` and update
  both apps + their contract tests in the same change.
- The hook never edits code itself; it only runs checks and reports.

## Why this matters for the submission

This hook is a headline item of the Kiro write-up: the skeleton's contract is
guarded by an automated drift check across both derived apps, which is the
operational meaning of "Skeleton Crew".
