# Acceptance suite
Use repository test frameworks; these scenarios are requirements, not executable tests.

| ID | Scenario | Expected |
|---|---|---|
| A01 | 8+5 incorrect twice, accept help | visual lesson starts, game state preserved |
| A02 | choose 1 instead of 2 in ten frame | specific hint, no incorrect success or advance |
| A03 | choose 2, then 13 | correct visual transformation and completed lesson |
| A04 | independent 7+5 transfer | independently graded, separate from assistance |
| A05 | 13−5 guided | correct remaining 8, valid intermediate calculations |
| A06 | pause, replay, skip, route change | no stale animation/audio, no duplicate outcome |
| A07 | TTS fails or autoplay blocked | complete readable captions, lesson continues |
| A08 | reduced motion, keyboard, screen reader, mobile | no essential information lost, usable focus and controls |
| A09 | disable Pip or feature flag | no unsolicited prompts; normal games work |
| A10 | repeated idle events or active success | no excessive prompts or idle-only escalation |
| A11 | malformed AI output, injected instructions, wrong math | reject and use approved lesson |
| A12 | retry same event ID | one persisted event |
| A13 | parent A requests parent B profile | denied without data disclosure |
| A14 | empty and mixed outcome datasets | correct denominators and no-data state |
| A15 | email opt-out and profile deletion | no new email and data handled according to retention policy |
| A16 | network loss and reconnect | existing game works; retry bounded and idempotent |
| A17 | concurrent lesson start | one active lesson, older callbacks ignored |

Property tests: generated arithmetic within supported ranges, zero, equal operands, boundary values and invalid inputs. Check object counts against displayed equations and grading. Performance: establish existing baseline; propose and measure budgets for animation frame time, startup and provider latency; do not claim unmeasured improvements. Include manual child-friendly UX review by adults and documented accessibility checks before release.
