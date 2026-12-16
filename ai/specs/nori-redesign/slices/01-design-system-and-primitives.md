# Slice 01 — Design system and primitives

## Agent assignment
Role: Design systems engineer. Dependencies: 00. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Tokens, shared UI primitives, component stories/tests. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Implement scoped variables/theme, typography, spacing, responsive containers, buttons, cards, forms, tabs, loading/error states. Audit contrast and preserve legacy game CSS. Document component props and examples. Freeze contract.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
Primitives demonstrated at all breakpoints; keyboard and contrast checks; no global game regressions; shared base commit published.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
