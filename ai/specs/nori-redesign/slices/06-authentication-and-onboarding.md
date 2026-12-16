# Slice 06 — Authentication and onboarding

## Agent assignment
Role: UX frontend agent. Dependencies: 01. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Auth/onboarding presentation and tests. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Refresh sign-in/signup, validation and existing password recovery. Preserve consent and auth callbacks. Create per-child baseline CTA only if existing feature supports it; child completes assessment. Use existing flows, not a new assessment engine.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
Auth and error flows pass; parent/child roles preserved; each existing eligible child CTA correct; missing baseline documented.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
