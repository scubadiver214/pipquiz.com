# Slice 07 — Child workspace and game shell

## Agent assignment
Role: Game UX agent. Dependencies: 01. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Child home and outer game chrome; not gameplay engine. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Simplify child navigation, game launch, accessible exit/pause, rewards display and existing resume. Isolate game CSS; no decorative animation during timing tasks. Preserve canvas sizing, controls, scoring and telemetry.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
Representative games tested on touch and desktop; same scores/rewards; no timers altered; no overlays obstruct game.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
