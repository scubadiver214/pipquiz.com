# Slice 10 — Independent QA and remediation

## Agent assignment
Role: QA agent. Dependencies: 09. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Tests and evidence; fixes routed to owners. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Execute QUALITY-GATES, add regression tests using existing tooling, compare baseline metrics, verify role boundaries and game scoring. Record severity and reproduction. Lead assigns fixes and re-tests.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
No open critical/high regressions; actual results and screenshots recorded; known exceptions approved; independent review complete.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
