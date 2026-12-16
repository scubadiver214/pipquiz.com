# Slice 11 — Preview and release readiness

## Agent assignment
Role: Release lead. Dependencies: 10. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Release documentation and existing deployment configuration only if approved. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Prepare preview build, smoke test, review checklist, staged rollout if supported, monitoring and rollback. Obtain explicit production deployment approval. Record prior deploy and recovery steps.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
Preview approved; rollback documented; no destructive changes; production not deployed without authorization.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
