# Per-child controls and learning history

## Scope and dependencies

Slices 10 and 11 use the existing parent cookie, verified household, active child check, play catalog, PostgreSQL sessions, TanStack Query cache and Account cards. Apply FluentMigrator migration `202612130100` after the play and Pip migrations and before starting the updated API. It adds permission columns and a help table. Rolling it back removes those columns and help records.

## Settings and consent

New profiles start with Balanced (the original `coach` preset) at low frequency. Existing profiles retain their previous frequency and opt-outs. On Demand suppresses unsolicited help. Playful adds check-ins. The [enhancement guide](interactive-companion/IMPLEMENTATION.md) describes the additional Off and Minimal choices. Changing individual scheduling or assistance settings switches the profile to Custom. Presets leave consent, sound, motion and storage choices alone.

Typed messages, AI and microphone start off. Sound and narration start on. Migration `202612240000` also turns those three switches on for profiles that still had the old muted defaults. The first three permissions each require the household's verified email and a valid account password in `parentPassword` on the settings PUT. AI and microphone require typed messages. Turning typing off in Account also revokes both. The password is verified using the existing hasher, stays out of the query cache and is excluded from database parameters. Older callers may omit the new fields. Prompting for a password confirms the signed-in parent account. Production consent and provider eligibility still require separate review.

## Records and cleanup

- `POST /api/pip/children/{id}/assistance` receives a session ID, item ID, help kind and stage. It verifies the household, active child, enabled settings, current session and exact catalog item under the same child lock as play. Duplicate offers, declines and acceptances reuse one row per session, item and help kind.
- Only the play scorer records a subsequent success, in the same transaction as the correct answer. A client reporting “solved” can only confirm a result already recorded. Late help after the scorer advances the item is rejected. Help never changes scores or supplies an answer.
- The preferred form of help is the type with the highest proportion of accepted items solved afterward, breaking ties by latest acceptance. No result is suggested without a recorded success. There is no separate profile to erase.
- The date-filtered conversations list also returns help grouped by game session in Account. Clearing all history removes transcripts and help for that profile. Individual conversation deletion removes just that transcript. Deleting a profile cascades through its sessions. Saved help contains timestamps, item and session references and the help type. It contains no raw answers, free text or recordings.
- Turning off history stops new saved chats and help and disables preference inference. Earlier records remain available until deleted or expired. Retention defaults to 30 days with 7 and 90 day alternatives. Expiration uses elapsed 24-hour days from chat start or first help on the item. Shortening the period immediately deletes older records. An extension first removes already expired records. The API sweeps all profiles at startup and hourly and excludes expired records from parent and live reads.

## Files and verification

Backend changes are in `PipQuiz.Migrations/202612130100_PipLearning.cs`, `PipQuiz.Api/Play/PlaySessions.cs` and `Pip/{PipEndpoints,PipStore,PipRetention,PipAssistance,PipServiceCollectionExtensions}.cs`. Web changes are in `features/pip/{PipPreferencesCard.tsx,PipHistoryCard.tsx,pipApi.ts}`.

The six cases in `PipLearningTests.cs` cover defaults, preset normalization, parent confirmation, legacy updates, immediate revocation, forged successes, retries, late posts, profile isolation, no-history mode, date filtering, cascade deletion and retention with a simulated clock. Existing `PipHistoryTests.cs` and `PipScopingTests.cs` explicitly opt in for text and use manual starters. The focused API run passed all 86 tests in the Pip, Play and health filters. ESLint passed for the settings, history and API client files.

## Limits

Only server-backed play sessions participate in saved help. A lost or late offer may leave an incomplete history entry. Game progress and scoring remain independent. The existing household login authorizes parent review of all owned profiles. This work does not add a separate parent session or PIN for shared devices. Retention covers the live application database. Backup retention and legal review remain deployment responsibilities.

## Activity preferences and session deletion · December 13, 2026

For [slice D](INTEGRATION.md), `PipStore.cs` and `PipEndpoints.cs` now return `preferredHelpByActivity` on settings reads and updates. The same query computes the existing `preferredHelp` for older clients. Each activity ranks eligible help by the fraction of accepted items subsequently solved, then by latest acceptance. Exact ties favor a clue. Activities without any confirmed success have no entry. Turning off Pip, saved history or educational hints yields an empty map. Turning off instructional animations excludes demonstrations. This reuses the existing play, assistance and report tables without a migration.

In **Account → Pip history → Help during play**, expand a session and choose **Delete session help**. The local time, activity and level help distinguish repeated visits. After confirmation, `DELETE /api/pip/children/{id}/assistance/{sessionId}` in `PipAssistance.cs` checks ownership and removes all help and Pip encouragement and break samples for that session, even if a date filter shows only some rows. Transcripts, other sessions, gameplay timing, scores and stars remain. The action is repeatable. An ongoing session can record new help afterward if saving remains enabled.

`pipApi.ts`, `PipHistoryCard.tsx` and `history.ts` handle the new response, deletion and profile-specific cache refresh. All 24 local tests in the learning, history, profile isolation and report suites passed with disposable PostgreSQL. `PipLearningTests.cs` covers activity ranking, permission changes, retention, sibling and household isolation, repeated deletion and preserved progress. All three `history.test.ts` tests, focused ESLint and the web TypeScript check passed.
