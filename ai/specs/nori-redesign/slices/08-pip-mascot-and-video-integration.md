# Slice 08 — Pip mascot and video integration

## Agent assignment
Role: Motion/accessibility agent. Dependencies: 01. Read README, AGENT-CONTRACT, DESIGN-SYSTEM, UX-BLUEPRINT and QUALITY-GATES.

## Scope and ownership
Existing mascot and video presentation only. Use exact paths from lead's ownership manifest.

## Implementation steps
1. Inspect current implementation and baseline relevant behavior.
2. Restyle existing Pip bubbles and controls, ensure non-overlap, reduced motion, existing disable preference and history remain. Integrate existing video trigger through shell slot with captions/chapters if available; no autoplay. Do not build missing LLM or video infrastructure.
3. Add or update focused tests, run repository checks and capture evidence.
4. Submit changes independently; report shared contract requests to lead.

## Acceptance criteria
Existing Pip preferences respected; no interruption of assessment; accessible player/close; absent features explicitly deferred.

## Handoff
Return branch/commit, actual changed paths, test commands/results, screenshot evidence, unresolved risks and integration instructions. Do not claim completion if blocked.
