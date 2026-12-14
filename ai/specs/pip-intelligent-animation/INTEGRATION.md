# Pip integration review · December 13, 2026

This is a follow-up to the [implementation roadmap](IMPLEMENTATION.md) and its [companion update](interactive-companion/IMPLEMENTATION.md). The target is [PLAN.md](PLAN.md). The nested teaching kit is a separate proposal.

## Discovery and decisions before coding

The existing app already has the 15-state layered pencil, bounded motion and pointing, a per-tab React host, local speech controls, a shared game channel, 21 lesson types and a signed-in coach. The original brand SVG separates the p and q, eyes, pupils, brows, mouth and tongue, pencil body, eraser and tip. The current articulated character has glasses, arms and hands for gestures. Keep both. Next App Router mounts the host through signed-in docks and suspends it during play. TanStack Query scopes settings and history by profile. The .NET API checks household and active child cookies. Its Dapper transactions and PostgreSQL migrations already handle consent, retention, authorized transcripts and assistance. Server scoring owns catalog answers, hint charges and stars. The two bonus games own their boards. The existing model broker, local tools and reviewed-gateway switch are sufficient. There is no second tool server or new data processor.

The review found gaps in the path from a clue to a demonstration. Step by step can show a sentence without interactive steps. An alternate example has no diagram. The bonus math puzzle only provides a generic clue. The coach records an offer before it changes kind and can reopen after the child closes it while a hint is pending. A quick reply of Maybe later ends a chat without setting the dismissal hold. Custom cannot be selected. Practice in conversation repeats a fixed example, and learning preferences pool unrelated activities.

## Contracts and security

- Keep the typed game channel. A live lesson receives only bounded public quantities. It has no answer choices, generated text, game callback or scoring authority. Add an optional local `guided` boolean to `Lesson` for the counting, addition and subtraction walkthrough. Guided interactions wait for the child. A separate worked example uses validated operands with a different result, identified as an example. Keep the existing `practice` flag for standalone answers only. No saved answers, new provider calls or extra hint charges.
- Keep the existing per-child preferences and history routes. Add optional `preferredHelpByActivity` as a record of activity IDs to clue or visual, derived from retained, accepted help and scorer-confirmed outcomes. Keep `preferredHelp` for old clients. Allow parents to remove the help for one owned session via DELETE /api/pip/children/{id}/assistance/{sessionId}. No new table, separate preference record or migration. Use existing settings to represent Custom. Distinguish manual control from eligibility for automatic appearances.
- The browser validates the complete turn shape before rendering. Keep message IDs, intents, animation identifiers, action destinations and lesson schemas bounded. The server handles typed requests using age-banded practice, moderation before tools, local fallback and the existing opt-ins and budgets. A reviewed provider can receive a screened, normalized question, the reading band and an approved topic. The API withholds names, identifiers, transcripts, game answers and scores. Keep external AI off for local tests and pending production review.

## Execution order

| Slice | Depends on | Acceptance and automated proof |
| --- | --- | --- |
| A · Discovery | Existing 01–16 | Map the current contracts and review the signed-in math flow, settings, history, model policy and guest boundaries. |
| B · Pirate Math | A | Give a clue, show a visual, complete a guided operation and view a separate example. One server hint, no live result, only the board scores. Test valid ranges, pause, dismissal and narrow screens. |
| C · Local teaching and conversation | A | Validate age-banded practice, safe follow-ups and declined or unsafe requests. Exercise fake-provider failures and strict client decoding. |
| D · Learning history and controls | A | Verify per-activity outcome selection, opt-outs, selective deletion, retention and profile isolation in PostgreSQL. Select Custom in Account and preserve consent. |
| E · Shared integration | B verified, C and D contracts | Apply the same help policy to other activities and bonus boards. Check timed suppression, activity-specific help, no extra saved data, and consistent dismissal across the hub and games. |
| F · Review | B–E | Run API and web suites, type check, lint, production build and disposable Chrome scenarios. Record results, limitations and release gates. |

## Changes by slice

### B and E · Help during play

From a signed-in child profile, start Pirate Math. Ask Pip or, with normal motion and automatic help enabled, try two wrong choices on an untimed item. Choose **Give me a clue**, **Guide me**, **Show me how**, then **Step by step**. Count, add or remove the coins. Choose **A different example** to see a different calculation. **Let me try** returns to the board. Only a game answer can advance the item.

- `pip/GameCoach.tsx`, `coaching.ts` and `coach.module.css` put the preferred choice first for both keyboard and pointer users. The offer can change after another miss. Closing the panel while a hint is pending cancels the walkthrough. The game can still finish recording a requested hint. The [guided lesson](ANIMATION.md) loads on demand and moves keyboard focus to each available coin.
- `Play/PlaySessions.cs` adds the optional response header `X-Play-Item-Hinted: 1` when resuming an item that already used a hint. `play/usePlaySession.ts` and `pip/gameEvents.ts` use the flag so Pip can reuse the hint after reload or history deletion. The response body, sequence rules and scoring are unchanged. An older API without that header cannot restore this flag.
- Each game gets a question suited to its objective. `pattern-lab/Lab.tsx` and `pips/PipsGame.tsx` report resumed hint state. `pips/coaching.ts` chooses a separate addition or multiplication example using distinct operands whose result is absent from the group. Only the validated example enters the channel. Bonus progress stays on the device.

### C and D · Conversation, permissions and memory

- [Conversation service](INTELLIGENCE.md) documents local practice, the approved topic vocabulary and model gates. `PipEndpoints.cs` gives typed declines and quick replies the same server hold, including when history is off. `HttpPipMessageProvider.ts` checks the complete turn and conversation ID. `PipHost.tsx` closes on dismissal without preventing the child from opening Pip manually.
- `PipLanguageModel.cs` and `PipModelBroker.cs` log total token usage and optional estimated USD cost when both route prices and a consistent usage breakdown are available. This works with an in-process adapter and no extra service. A fake gateway tests missing, invalid and valid usage.
- `interaction.ts`, `PipPreferencesCard.tsx` and the preferences endpoint retain the existing On Demand, Balanced and Playful labels for Quiet, Coach and Friendly. Minimal remains a combination of individual controls. Custom is selectable. Switching styles preserves disabled hints and animations. Typing, AI and microphone permissions remain separate.
- [Learning history](LEARNING.md) describes per-activity recommendations, deletion and isolation. An active session can create new help after deletion. Removing saved help has no effect on stars, attempts or hint charges. The existing `PipLearning` and reports migrations are sufficient.

### F · Verification and release boundaries

The integration tests extend `PlaySessionTests`, `PipDismissTests`, `PipLearningTests`, `PipIntelligenceTests`, `coaching.test.ts`, `history.test.ts`, `motion.test.ts`, `lessons.test.tsx`, `pips/round.test.ts` and `e2e/demo.e2e.ts`. The math checks enumerate all 420 valid pairs of starting coin count and change and compare worked examples against the live answers. The browser flow checks request counts, delayed hints, keyboard operation and parent history.

| Local checks on December 13 | Result |
| --- | --- |
| `src/api` · `dotnet build --no-restore -m:1` and `dotnet test --no-restore -m:1` | Zero warnings and errors, all 242 tests passed |
| `src/web` · `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | Passed, including 121 unit tests and the production Next build |
| `src/web` · `pnpm test:e2e` against the local production web build, API, PostgreSQL and Mailpit | All 24 Chrome scenarios passed. No disposable households remained. |

A 320 px review of Scout addition found duplicate guidance. After the wording change, the production build, web checks, Pirate Math scenario and a separate keyboard walkthrough of 3 + 2 passed. Focus reached the first coin on entry, moved to the newly added coins and returned to **Ask Pip** on closing. The game accepted the child's answer. The temporary database and mail containers were removed.

The connected companion requires an active household child. Guests can play the bonus games without a connected chat. The browser review uses Chrome with simulated viewport sizes and input modes. Physical devices, assistive technology, real speech recognition, production traffic and provider behavior still need separate review. Keep external AI disabled until the provider, child privacy, safety and consent reviews in [deployment readiness](IMPLEMENTATION.md) are complete.
