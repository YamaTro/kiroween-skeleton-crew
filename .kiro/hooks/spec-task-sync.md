# Hook Design — Spec-Task Sync Reminder

> Status: DESIGN DRAFT prepared before Kiro login (2026-11-30). To be wired up
> in Kiro after login and verified against Kiro CLI 3.7.1. Not yet active.

## Purpose

Keep the layered spec workflow honest: implementation tasks must trace back
to requirements, and a spec's `tasks.md` must reflect what is actually done.

## Trigger

- Event: file edit under `.kiro/specs/**` (any of requirements.md, design.md,
  tasks.md), or a `stop` event at the end of a Kiro chat session in this repo.

## Action

Ask the agent (prompt hook, no shell):

> "Before finishing: for the spec you just touched, verify (1) every checked
> task in tasks.md traces to a requirement in requirements.md, (2) every
> requirement has at least one task, and (3) no task is checked unless its
> tests/typecheck were run and passed in this session. Report gaps as a short
> list; do not edit the spec files to hide gaps."

## Behavior

- Report-only. Gaps are listed for the operator; nothing is auto-fixed or
  auto-checked-off. This keeps the spec files a truthful record for the Kiro
  write-up and for judges inspecting `/.kiro`.
