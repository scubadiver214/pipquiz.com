# Pip implementation roadmap

The [interactive companion enhancement](interactive-companion/IMPLEMENTATION.md) updates the character, positioning, Account labels and shared appearance budget described below.

The [December integration review](INTEGRATION.md) covers the guided math walkthrough, examples, practice follow-ups, dismissal holds, activity preferences, per-session deletion, cost estimates and latest verification.

## 01 · Discovery and boundaries

The web app uses Next App Router, React, CSS modules and TanStack Query. The signed-in layout mounts PipHost. Play has its own guarded layout and a separate small pencil in PlayCard. Pirate Math, Focus Find, the sample and the other nine activities already share usePlaySession. Pattern Lab and Pips have independent client state, optional timers and guest play. The brand SVG has layered letter-p/q, body, tip, eraser, ferrule, brows, eyes with clipped pupils, mouth and tongue. Reuse that geometry.

The same-origin API proxy forwards cookies to ASP.NET Core. A parent owns the household. The active child cookie is checked against that household. PlaySessions locks the child, scores attempts from private catalog answers and grants progress and stars at completion. Public prompts include a hint and renderer config. Keep the sequence and scoring contract, including the cost of requesting a game hint. Existing PostgreSQL tables, Dapper, FluentMigrator, IPipEventSink celebrations, IPipReplySource scripted catalog, per-child Pip settings and date-filtered parent transcripts are the starting point. There is no existing live model dependency.

## Contracts and data flow

- Publish typed activity events from shared play code, then from bonus adapters. A transient snapshot carries activity, category, level, public item, time, attempts, recent outcomes, assistance and play phase. Keep raw answers, names and gestures out. A local policy returns at most one offer, never changes the board, and defers to manual requests, the active profile and motion settings. Mount in flow within play, use the floating host elsewhere. Only the underlying activity scores a game answer.
- Character API in features/pip/PipAvatar.tsx exports default PipAvatar with state (PipState, lower-case names in PLAN), size (number), reduced (boolean). Lesson API in features/pip/lessons/Lesson.tsx exports default Lesson with spec (unknown, validated before render), reduced and narration booleans. Arithmetic specs use {type, operands} with type counting, addition, subtraction, multiplication or division, one operand for counting and two otherwise. Never print a live solution. Use isolated practice for interactive numeric answers. Lazy-load lessons.
- Extend existing flat preferences with preset (quiet, coach, friendly, custom), educationalHints, instructionalAnimations, friendlyCheckIns, breakReminders, sound, narration, microphone, freeText, aiConversations (booleans), retentionDays (integer), preferredHelp (nullable clue or visual, derived). randomAppearances controls all unsolicited offers. Default coach, no free text, AI, sound, mic or check-ins. Require parent confirmation for sensitive opt-ins. Keep legacy clients and explicit disabled settings working.
- Store only opt-in or otherwise permitted interactions. POST /api/pip/children/{id}/assistance receives {sessionId, itemId, kind, stage} with kind clue or visual, stage offered, accepted, declined or solved. Validate session ownership and item membership server-side, verify success against play records. Retain bounded assistance facts alongside conversation history with deletion, expiry and child cascade. Derive preferences from successful help, never infer personal traits. Browser context expires at session/child change. Bonus guest data stays local.
- Keep the conversations API. Optional turn fields animation, intent and instructionalVisualization use approved enums and the lesson schema above. Only opted-in free text can reach an enabled, reviewed backend model. Gate requests on server, moderate before storage and model access, give trusted-adult guidance on danger, validate outputs and fall back to the catalog. No model-generated links, markup, provider credentials, names, raw history or arbitrary tools. Use in-process educational functions instead of MCP because there is one server and authorization boundary. No provider or unrestricted chat enabled by this implementation by default.

## Execution graph and acceptance

| Slice | Depends on | Deliverable and automated proof |
| --- | --- | --- |
| 02 | 01 | Single layered actor and transitions, unit tests for conflicts and reduced motion |
| 03 | 02, 11 | Bubble, skip, quick replies, minimize, history, optional voice, keyboard and reduced-motion browser checks |
| 04 | 01 | Typed publisher and snapshot, test order, pause, retry and reset |
| 05 | 04, 11 | Intervention rules, simulated clock and seeded eligibility tests for quiet time and caps |
| 06 | 05, 10 | Progressive help, retain outcome, test no premature answer and manual opt-out |
| 07 | 01 | Validated lessons, arithmetic accuracy, invalid input rejection and interactive playback tests |
| 08 | 01, 12 | Backend model adapter, structured turns and outage fallback tests |
| 09 | 07, 08 | Bounded tools, validate arguments, reject unknown schemas and actions |
| 10 | 01 | Scoped assistance and retention migration, test deletion, isolation and no history |
| 11 | 01, 10 | Account presets and switches, test defaults, validation, opt-ins and persistence |
| 12 | 01 | Input and output policy, test private data, injection and distress |
| 13 | 08 | Cancellation, timeouts, profile limits, budgets, usage and cache tests |
| 14 | 02–07, 11 | First exercise Pirate Math from misses to help to correct attempt. Then share across play and bonus games. Test timed suppression and no scoring changes |
| 15 | 03–14 | API, web, mobile and keyboard browser suites, verify dismissal and parent review |
| 16 | 15 | Document integration, configuration, measured results, limitations and production checks |

Run the math path locally before widening the integration. Keep production AI off pending provider eligibility, privacy and consent review. Never deploy as part of these development checks.

## Integrated behavior · December 13, 2026

The implementation follows the [companion plan](PLAN.md). The shared contracts above were set before work on the actor and lessons, parent controls and conversation service began in parallel. Pirate Math was the first end-to-end check. The same coaching panel then went into the shared play shell and the two bonus games.

| Area | Implementation and evidence |
| --- | --- |
| Actor and practice | [Animation and lessons](ANIMATION.md) covers the 15 poses, 21 practice topics, supported inputs, controls and tests. |
| Account and data | [Learning history](LEARNING.md) covers migration `202612130100`, parent confirmation, undo limits, retention and the scorer. |
| Conversation service | [Intelligence](INTELLIGENCE.md) covers approved tools, the backend model adapter, settings, fallback, usage and limits. |
| Browser integration | The files below connect these pieces. The [Chrome scenarios](../../../src/web/e2e/demo.e2e.ts) exercise both age bands with disposable households. |

### Try it locally

1. Use a disposable database. Start the stack using [the source instructions](../../../src/README.md). Verify a test parent through Mailpit. Create a Sprout and a Scout. Pick the Sprout. Keep AI disabled.
2. With full motion and Balanced, open Pirate Math level one. Try two incorrect choices. The first miss leaves the board alone. The second offers encouragement or suggests slowing down. Choose **Give me a clue**, **Guide me** and **Show me how**. Mark the coins, try **Step by step** or **A different example**, then **Let me try**. A clue followed by a demonstration uses one game hint. Only the game accepts the answer.
3. Solve the item. In Account, expand the game under **Pip history**. Check the help and subsequent success. Clear all history to remove both help and chats for this child. Switch profiles to verify that the preferences are independent.
4. With the Scout, choose **Talk to Pip** and **Practice with Pip** from the hub. Select **Sharing equally**. Distribute twelve apples into three baskets and answer. This exercise is independent of game stars. With reduced motion, advance using **Next step**. No typing or voice permission is needed.
5. Try **Maybe later** during a game. Reload and verify that unsolicited offers stop while **Ask Pip** still works. For a manual-only experience choose On Demand in Account.

### Integration points

Web paths below are relative to `src/web/src/features`.

- `pip/PipHost.tsx`, `PipCharacter.tsx`, `PipBubble.tsx`, `PipLine.tsx`, `Dictate.tsx`, `pipSound.ts`, `useReducedMotion.ts` and the CSS modules handle the signed-in launcher, conversation, speech controls, motion and practice. A change of child or sensitive permission resets the conversation. Deleting the open conversation or clearing a child's history also removes that chat from the current view. `HttpPipMessageProvider.ts` checks the server turn before rendering.
- `pip/engagement.ts`, `events.ts` and `pipConfig.ts` handle hub activity. The default typing interval is 28 ms. Tapping a line reveals it immediately. Random gaps are 12–20, 6–12 or 3–6 minutes at low, normal or high frequency. The hub and game coach share a limit of three automatic appearances per child in a visit. A dismissal is saved for 90, 45 or 20 minutes respectively. Transient counters reset when the host unmounts.
- `pip/gameEvents.ts`, `coaching.ts` and `GameCoach.tsx` implement the board snapshot, intervention policy and in-flow help. Two, three and four misses trigger encouragement, a clue offer and an optional math demonstration. An open offer changes in place. The policy also checks inactivity, success streaks, personal bests, 15-minute breaks and the shared visit limit. Paused and timed challenges suppress unsolicited help. Calm mode and reduced motion leave manual help available.
- `play/ActivityPage.tsx`, `Game.tsx`, `PlayCard.tsx` and `usePlaySession.ts` supply child and level context and reuse the game's hint and attempt sequence. During a board, **Ask Pip** offers contextual help. The full conversation and practice picker are available from the hub and signed-in menus. Regular play uses the catalog hints. Pirate Math also has guided, item-specific visual lessons and alternate worked examples.
- `bonus/BonusCoach.tsx`, `pips/PipsGame.tsx` and `pattern-lab/Lab.tsx` adapt the two bonus games. Authenticated play uses each game's own hint controls. Guests retain the local games without a connected companion. Neither bonus adapter creates a Pip assistance record.
- `pip/coaching.test.ts` and `engagement.test.ts` inject time and random values to verify event order, privacy of the snapshot, escalation, pauses, cooldowns, dismissal, eligibility, invalid turns and live answer handling.

### Adding a game

Use the existing `Game` wrapper for catalog play. Supply public prompts and a hint and register the objective and category in `gameEvents.ts`, and list timed activities in `pipConfig.coaching.timed`. For a custom board, create one `createGameEvents` channel per mounted board. Call `start` with the public item and timing flag, `submit` before a turn, then `answer` with the acknowledged outcome and next public item. Signal `hint`, `progress`, `pause`, `complete` and `exit` at their corresponding boundaries. Give the panel the same channel and the game's real pause and hint handlers. Never include a submitted answer, a solution, a profile name or raw gestures. Add a policy test and a browser check for the board.

### Before a production rollout

- Review retention **before** applying the migration. Existing preferences keep their frequency and opt-outs under Custom. New profiles use Balanced at low frequency. The updated API deletes expired chats and help on startup and hourly, including existing chats beyond the default 30 days. Test backups, restoration, shortening retention and deletion in a staging copy. A schema rollback cannot recover purged history. Migrate first, then start the API and matching web build.
- Keep live AI disabled pending provider eligibility, independent review of child privacy and consent, moderation and accuracy testing, and a decision on provider data handling. Include the [FTC's COPPA guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) in that review. Parent password confirmation alone does not establish compliance. The existing household session permits access to Account on a shared device.
- Simulate outages and review token counts, cache and limit events. Configure cost alerts using the chosen provider's pricing. Temporary sessions, quotas and cache are per API process. Review coordination before deploying multiple replicas. No model or external tool is required for standard hints, lessons or quick replies.
- Test narration, denied permissions, speech recognition and assistive technology on target devices. Dictation requires [on-device speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally) and a deliberate tap. Missing support leaves typing available when authorized. Review the remaining [public launch checks](../../../src/RELEASE.md).

### Initial companion verification · December 13, 2026

| Check | Result |
| --- | --- |
| `dotnet build --no-restore -m:1` in `src/api` | Passed with zero errors or warnings |
| `dotnet test --no-restore -m:1` | 204 passed, zero skipped |
| `pnpm typecheck`, `pnpm lint` and `pnpm build` in `src/web` | Passed |
| `pnpm test` | 103 passed in 18 files |
| `pnpm test:e2e` | 12 passed in Chrome against the standalone web build, real local API, PostgreSQL 17 and Mailpit |

The browser suite checks a 320 px Pirate Math session, a single hint charge, no premature answer, parent review and deletion of saved help, profile switching, keyboard control, reduced motion, consent, a draft from a simulated speech recognizer and interactive division. It also exercises both bonus adapters and guest play. A separate 375 × 812 visual review covered counting on, the division baskets, a solved example and the collapsed hub launcher. All disposable households were removed. These checks used a simulated model provider and no live microphone. They did not exercise a public deployment or change the existing Aspire database.
