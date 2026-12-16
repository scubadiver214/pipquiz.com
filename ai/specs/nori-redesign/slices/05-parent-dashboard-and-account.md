# Slice 05 — Parent dashboard and account

## Agent assignment
Role: Data visualization/frontend agent. Dependencies: 01. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Parent dashboard/account presentation only. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Modernize child switcher, account summary, real progress chart and history, baseline status and notification preferences if present. Reuse APIs and chart libraries; no fake metrics. Include chart accessible table and safe empty states.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
Cross-child isolation; real scores unchanged; missing data handled; settings persist; chart units and dates accurate.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
