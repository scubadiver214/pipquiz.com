# Pips Math Puzzle

## 1. Repository assessment

PipQuiz uses pnpm, Next App Router, React, TypeScript, MUI, local fonts, CSS Modules,
Vitest and Playwright under `src/web`. The .NET API owns authenticated play, grading,
daily plans and family stars in PostgreSQL. Both `(app)` and `play` require a session.
The independent route `/bonus/pips-math-puzzle` uses the root theme and its own compact
play header. The hub and the public activity list each link to it. The bonus sits
outside the ten regular activities and the unlock requirements.

## 2. Product and first release

A new player can press Play once, tap through a worked example, then find a matching
number in each set. Those numbers become the last puzzle. A returning player can
continue, review local results or choose a different level. A parent can keep motion
and sound low. This release targets solo play through slice 4. No account is needed.
The first milestone is one full Tiny Pips addition round, playable again immediately.

## 3. Rules and proof

Tap **only the result**. For 2, 3, 5, 9 the six pair sums are 5, 7, 11, 8, 12, 14.
Only 5 is present. Cells have distinct IDs. Generated values are distinct positive
safe integers, at least 2 for multiplication. The solver can also reason about equal
values on different cells. Multiple pairs may prove one result. Two result cells
invalidate a board. Keep one operation throughout.

| Level | Groups | Cells each | Addition ceiling | Multiplication ceiling |
| --- | ---: | ---: | ---: | ---: |
| Tiny | 3 | 4 | 10 | — |
| Little | 4 | 4 | 20 | — |
| Brainy | 5 | 6 | 50 | 100 |
| Master | 6 | 8 | 100 | 144 |

Three is the minimum finale size. For example, 3, 4, 7 form a valid finale.
Their feeders can be [1,2,3,8], [1,3,4,9], [2,5,7,8]. For products every finale
number must itself factor into two different allowed values. Generate the finale
first from reachable targets and require exactly one result by exhaustive search.
For each position i require the unique feeder result to equal finale[i], then
verify the entire assembly again. By construction the collected numbers solve
exactly one finale. Reject invalid configurations and cap retries. Check fixed
fallbacks against the same verifier. Record generation diagnostics only in memory.

## 4. Architecture and decisions

```
homepage + hub → bonus route → game client → round reducer → engine/
                                 ↕                  ↓
                            local store        score summary
```

Keep the pure engine in `src/web/src/features/pips/engine/`, within the existing
build. No framework imports, browser globals, database or inference in math code.
The engine entry is `engine/index.ts`. Shared contract before implementation:

- Operation = "add" | "multiply", Tier = "tiny" | "little" | "brainy" | "master".
- difficulty(tier, operation) → DifficultyConfig {tier, operation, groups, cells, min, max}.
- NumberCell {id: string, value: number}, NumberGroup = readonly NumberCell[].
- PuzzleDefinition {version: 1, seed: number, config: DifficultyConfig,
  groups: readonly NumberGroup[], finale: NumberGroup}. Seeds are unsigned 32-bit integers.
- generatePuzzle(config, seed) → PuzzleDefinition. validatePuzzle(puzzle) → {valid: boolean, ...}.
  findValidAnswers(group, operation) → SolutionCandidate[] where each item has
  answer: NumberCell and pairs: readonly (readonly [NumberCell, NumberCell])[].
- round.ts owns RoundState, PlayerMove, applyMove and scoreRound. Browser input only
  supplies a cell ID and current group, never correctness. Solved groups lock until
  Next. The last Next opens the finale. Wrong taps retain the group. Pause hides it.
  Home → tutorial (optional) → group ↔ feedback → finale → results → replay/home.
  Hidden tabs pause active rounds. Time has no effect on validity or stars.
- Save version, tier, operation, seed, position, attempts, hint counters, preferences
  and a bounded recent history locally. Validate and regenerate on restore. No keys
  or serialized answers needed. Keep anonymous guest and selected player data separate.
  No guest migration, cookies written, analytics or API writes. Stored data is untrusted,
  visible to someone with access to the device and clearable in the game.
  A loaded game works without further requests. Offline first load is outside scope.

## 5. UX

- Entry has Pip, a worked example, level and operation choices, prominent Play or
  Resume, How to play, progress and preferences. Default practice is untimed.
- Tutorial invites tapping the result, shows the equation and supports replay.
  The real board has one short prompt, large number buttons, a fixed-order collection
  row and three hints (subset, operand, equation). Speak reads the prompt on request.
- Phone layouts stack. Larger screens keep help and the collection near the board.
  Finale reuses the collected values and same controls. Results show stars, correct
  picks / all picks, hints and replay. Suggestions never change a running game.
- All controls are native keyboard targets. Announce results, move focus on screen
  changes, use shape/text as well as color and respect reduced motion.

## 6. Implementation board

Critical path is 001 → 002 → 003 → 004 → 005. Future server work branches from 004.

| ID | Slice, owner, size | Requires | Status | Acceptance |
| --- | --- | --- | --- | --- |
| PIP-MATH-001 | 0. Rules, design, lead, S | — | done | Given both layouts, when choosing placement, then a guest reaches a bonus without changing regular access. |
| PIP-MATH-002 | 1. Solver and seeded generation, math, L | 001 | done | Given all presets, when verifying 10,000 seeds, then every mapped group and finale has one result. |
| PIP-MATH-003 | 2. Play and replay, UI, M | 002 | done | Given Tiny, when completing three groups, then their results form the finale and a new round is available. |
| PIP-MATH-004 | 3. Tutorial, hints, pause, save and access, UI and QA, L | 003 | done | Given interrupted play, when reloading, then the same puzzle resumes with its hints and attempts. |
| PIP-MATH-005 | 4. Tiers and operations, UI and math, M | 004 | done | Given a harder preset, when starting it, then the operation and range stay clear and fixed. |
| PIP-MATH-006 | 5. Cloud play, API, L | 004, consent design | todo | Given two households, when one requests the other's session, then access fails and data is unchanged. |
| PIP-MATH-007 | 6. Cosmetics and reports, API and UX, L | 006 | todo | Given a verified finish, when replaying a request, then each reward is earned only once. |
| PIP-MATH-008 | 7. Release review, operations, L | release scope | todo | Given a candidate, when privacy, IP, mobile, load, backup and rollback reviews pass, then record evidence and owners before release. |

## 7. Handoff

- Math delivered the engine, fallback boards and proofs under `features/pips/engine`.
  The lead reviewed the arithmetic, verified the six seed-42 outputs, and pinned
  their tile order in the test suite. Retain v1 generation for saves or migrate them
  before changing draw order.
- QA supplied browser tests in `e2e/pips.e2e.ts` with a separate solver. The lead
  extended these for offline play, invalid saves, rotation, settings and clearing data.
  The family demo checks isolation across selected children.
- The lead integrated the public route, both entry links, screens, scoring and saves.
  Existing brand art supplies Pip. No external puzzles or source assets were used.

### Shipped behavior

The generator enumerates reachable results, picks a proven equation, then scans a
shuffled list of distractors once per group. Each addition to the group must preserve
uniqueness. The exhaustive solver costs O(n³) for at most eight cells. The generator
tries at most 12 assemblies before independently validating a fixed fallback.
Multiplication feeder pairs come from tables through 10 and 12 respectively.

A correct pick locks the number buttons. Next advances one position and Start finale
opens the collected tiles. No separate mode page is needed. Completing a puzzle gives
one star, 60% correct gives two, and 80% gives three. Accuracy counts each solved group
and the finale once, divided by all tile picks including retries. Hints and time are
separate. After three consecutive rounds at the same level and operation, all at 80%
or higher without hints, suggest the next level. When each round is below 60% or
uses at least three hints, suggest the previous eligible level. Never switch automatically.

The page reads the existing household child list only when a session cookie is present.
A hash of the active profile ID partitions local saves. Guests share a separate browser
slot. Anyone with browser storage access can read local saves. The game honors parent
limits on sound and motion. It persists one unfinished round and the last 12 results,
plus preferences, in localStorage until cleared or evicted. My progress → Clear progress
removes the current slot. Clearing browser site data removes all slots. A parent account
deletion on the server cannot clear remote browser storage. No automatic upload,
private messages, IP-based tracking, external analytics or client-granted family rewards.
A blocked storage write reports that progress will be lost when leaving. A malformed
save opens the game menu with a notice. The timer waits during feedback
and pauses when the document is hidden. Reload opens a saved round paused.

## 8. Verification

Local checks on 2026-12-13

- TypeScript, ESLint and production build passed. Prettier checked the new TypeScript
  files at a print width of 110.
- All 74 web unit tests passed, including 29 for the game. The independent arithmetic
  check covered 2,000 seeds per preset, 12,000 puzzles in total, and 1,000 extra
  random groups with repeated values. Zero full assemblies were rejected in this sample.
  No puzzle needed the fallback. Forced fallbacks passed separately for all six presets.
- All seven Playwright tests passed against local Aspire and Chrome, including
  four guest scenarios and the family demo. Tests cover keyboard answers, retries,
  a paused reload, device settings, replay, offline completion, storage errors,
  profile switching and clearing progress.
- Manual screenshot review and automated axe scans of the game area covered the menu,
  tutorial, board, hints, finale, results, settings and history. No violations reported
  on sampled states. Checked 320, 390, 768, 844 and 1280 CSS pixel widths. Physical
  devices, assistive technology sessions and family usability testing remain open.

## 9. Risks and open questions

1. Incorrect arithmetic or repeated advances undermine learning. Require the solver,
   unique IDs, phase guards and independent tests.
2. Local results can be edited or read on shared devices. They confer no household
   rewards. Future sync needs authenticated owner checks, server verification, consent,
   deletion/export, retention and a reviewed migration/rollback plan.
3. A three-number sum can be guessed by size. Use this as a first scaffold and offer
   four or more numbers next. Confirm comprehension and ranges with families.
4. Treat external material as inspiration only. No external puzzle sets, assets,
   code or reference-specific behavior required. Privacy and IP review before launch
   remain open. No claims about age suitability, clinical results or legal compliance.

## 10. Reproduce

From `src/web` first run `pnpm exec vitest run src/features/pips`, then `pnpm dev`.
Open http://localhost:3000/bonus/pips-math-puzzle. Select Play, follow the example,
solve three Tiny groups, solve the finale and play another. In a second terminal run
`PIPQUIZ_WEB_URL=http://localhost:3000 pnpm test:e2e pips`. Also run
`pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`.

For the signed-in demo use Aspire and the two local URLs as in
[the web test instructions](../../src/README.md). The guest route works with only the
web server and no session cookie.
