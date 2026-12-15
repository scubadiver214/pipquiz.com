# Focus & Growth · local pilot decision

[The focus plan](../../ai/specs/focus-survey/PipQuiz-Focus-Plan.md) covers the standalone demo and the signed-in integration. Star Watch is separate from Focus Find, the existing practice activity.

## Try the integrated PipQuiz site

The pilot is for adults using synthetic profiles only. From `src`, run `PIPQUIZ_FOCUS_PILOT=1 aspire run` with Docker running. Use the web URL printed by Aspire. Use a separate browser profile if another localhost site has an active PipQuiz session. Ports alone do not isolate cookies. Only run one instance against the sandbox volume at a time.

1. Sign in to a verified fictional household in the sandbox. The normal local database and the pilot use separate PostgreSQL volumes. A new sandbox starts empty. The local Aspire stack captures account verification in Mailpit.
2. Choose **Focus & Growth** in the header or mobile menu, or open **Account → Children**. A successful **Add child** takes you directly to the new profile’s invitation. **Do this later** returns to Account. A deferred invitation belongs to the saved profile ID. Editing a name or refreshing never creates a separate invitation.
3. Select the device and confirm the fictional profile is aged 7–8 in Sprout. This is the overlap between the site and the original pilot. No birth date is collected. Choose **Start [name]’s first check-in** to enter the existing child session, or **Allow for later** to offer it from the child’s hub. Other ages can use the ordinary games.
4. Choose **I’m ready → Try it**. Catch the stars and let the moons pass. Practice takes 13.5 seconds. **Start check-in** starts a separate 90-second round. Ordinary games and practice do not contribute to the report. The child may choose the suggested game or browse all games.
5. Open **Parent report** or **Focus & Growth** and enter the household password to leave child mode. The demo code does not work here. Review the dated results and exclusions, download history, turn off future runs or delete Star Watch data for this profile.

The routes are `/account/focus` and `/star-watch`. The second requires an active, authorized, due child. The website uses a dedicated page without the navigation, chat or coaching dock during play. Before and after a round, optional narration uses a local English browser voice when available. Browser autoplay and voice availability vary. The timed runner makes no per-shape requests. A network failure can be retried with the same submission in the current page.

## Local storage and rollback

`src/apphost.cs` selects the isolated `pipquiz-focus-sandbox` volume for both `1` and `read`. Restart with `PIPQUIZ_FOCUS_PILOT=read aspire run` to cancel open rounds, hide invitations, and retain parent review, download and deletion. Without the flag the standard stack uses its ordinary volume. The feature is unavailable outside development. No production migration or public release is part of this work.

`src/api/src/PipQuiz.Migrations/202612140000_StarWatch.cs` defines settings and dated attempts. `StarWatch/WatchEndpoints.cs` checks ownership, session mode, verification and permission. Starts serialize on the owned child, use a unique daily record in a frozen time zone and expire after five minutes. The API scores the assigned form, retains four counts or an exclusion, and checks retry digests. Raw response arrays and timing events are not written to the database. A missing completion appears as interrupted. Withdrawal invalidates pending attempts. Child deletion cascades to settings and history. No email or model integration was added.

The first valid result per comparable setup is derived in date order. An interrupted day consumes a start. An input, device or age-band change separates comparisons. The local check box is a test control. A browser cannot establish who physically played. Before any family rollout, review eligibility, consent, protocol validity, accessibility, retention and deletion. No automated retention period has been selected.

## Integration tests

From `src/api`, run `dotnet test --filter FullyQualifiedName~StarWatch` with Docker available. These tests cover the default-off host, authorization, competing requests, a controlled multiweek calendar, withdrawal, expiration, read-only rollback and deletion. From `src/web`, run `pnpm test:e2e star-watch` with `PIPQUIZ_WEB_URL` pointing at the local sandbox URL and `PIPQUIZ_WATCH_TEST_EMAIL` and `PIPQUIZ_WATCH_TEST_PASSWORD` set for a verified synthetic test household with room for two profiles. The browser test uses the real 90-second clock and removes the two profiles it creates. It skips when the test credentials or loopback host are unavailable.

## Standalone demo with a fictional family

From `src/web`, run `pnpm demo:focus` and open [the loopback demo](http://127.0.0.1:5186/). The command sets `PIPQUIZ_FOCUS_DEMO=1` for this process. The normal app has no demo entry point. Stop the command with Ctrl+C.

**Adult testers only.** Signup, permissions, the calendar and profiles are fictional. The runner now responds to your actual presses.

1. Create the demo parent account, choose **Add a child**, save Ava and select **Do this later**. Add another child and save Sam.
2. Start Sam’s first check-in. Choose the device and optional **Read aloud** and **Show Pip** settings. Previewing the shapes is unscored. Allow the handoff, then choose **I’m ready** and **Try it**.
3. Tap or click the stationary pad for stars and let moons pass. With keyboard focus on the pad, use Space or Enter. Use one input method throughout. Complete six practice pictures, then choose **Start check-in**. After 90 seconds, try the suggested game or **Switch to parent** with **2 4 6 8**. Ava is still waiting.
4. Open **Account → Children → Focus & Growth → View progress** for the playtest counts. **View fictional example through Oct 26** opens a separate read-only reference. It never contributes to your results. In the example, compare Sep 1 (13/20 stars, 2/20 moons) with Oct 26 (18/20, 3/20). Sep 28 is a gap. Switch to **Three-round comparison** for 42/60 versus 51/60 stars and 6/60 moons in each period.
5. **Reset fictional family** clears the tab’s demo data. For other paths, try Leo’s unavailable age band, defer at the child prompt, stop a check-in or report help. **Move demo to…** advances the fictional calendar without adding scores.

The story lives in `src/web/dev/focus`. The reusable scorer, history, recommendations and chart live in `src/web/src/features/star-watch`. Run `pnpm typecheck`, `pnpm exec eslint dev/focus src/features/star-watch`, `pnpm test` and `pnpm test:focus` from `src/web`. The last command starts its own loopback process on port 5187 and uses the existing Playwright installation.

## Standalone runner rules and limits

- Six unscored pictures take 13.5 seconds. Catch at least two stars and skip at least two moons. After one demonstration and retry, ordinary games remain available without a score. Practice never consumes a measured start.
- `runner.ts` uses absolute offsets from a monotonic start. Each picture stays active for 1,800 ms followed by 450 ms blank. There are ten stars and ten moons in each of two 45-second halves. Forms A and B alternate. B reverses A to retain balance and transition counts. Both orders and the 150 ms maximum frame gap are provisional engineering choices pending review.
- `StarWatch.tsx` pre-renders both SVGs. Only the first new press in a visible active interval counts. No countdown, coaching, audio, navigation or scoring feedback runs during the check-in. The independent round uses the input method established in practice. A change in device or input between rounds starts a separate series.
- Stop, Escape, a break, reported help, changing controls, focus loss, a hidden page, a stalled clock or reloading during a round leaves only an exclusion. The day is used. **Practice for fun** cannot resume or score that round. On control or presentation difficulties, stop and choose ordinary play. This visual task has no validated alternative protocol yet.
- The loaded page runs offline. Narration uses bundled WAV clips generated locally with macOS Samantha for the fictional names and short prompts. Sound defaults off. **Listen again** is available when sound is enabled. A fresh page load still needs the local development server.
- The v2 tab state starts separately from the simulated v1 records. Session storage keeps summary counts, dates, setup, exclusions and demo preferences. Raw presses stay in memory during play. The code gate and daily limits are a local prototype. The integrated site uses the API instead.

## Original discovery notes before website integration

Paths below are relative to `src/web/src` for web code and `src/api/src/PipQuiz.Api` for API code.

- `app/(auth)/register/page.tsx` and `features/auth/RegisterForm.tsx` register a parent and navigate to `/account`. Registration creates no child. After email confirmation, both first and subsequent profiles use `app/(app)/account/page.tsx` → `features/children/ChildrenSection.tsx` → `AddChildForm.tsx` → `api.ts#addChild`. There is one POST to `/api/children`. The form currently discards the created DTO before invalidating the list. A future hook should use its stable ID and reconcile pending status on list reads. `EditChildForm.tsx` patches an existing child. The hub picker only selects.
- `app/(app)/layout.tsx` uses `components/Shell.tsx` for the Account link and `components/SiteNav.tsx` for both desktop links and the mobile menu. `features/children/PlayAs.tsx` selects a profile, then opens `app/(app)/hub/page.tsx`. That page allows switching siblings. `app/play/layout.tsx` retains site chrome. A locked check-in needs a separate presentation and stronger switching restrictions.
- `features/auth/session.ts`, the Account and reports pages and `features/auth/ParentGate.tsx` check session mode and require password re-entry. API `Auth/SessionCookie.cs`, `Auth/AuthEndpoints.cs`, `Children/ChildrenEndpoints.cs`, `Children/ActiveChild.cs` and `Children/ChildStore.cs` bind the signed ticket to a household and recheck ownership. Creation requires parent mode and verified email. Selection and listing allow household members. A selected profile cannot authorize a family report.
- `Play/PlayCatalog.cs` loads `Content/<id>/*.json`. `Progress/ProgressEndpoints.cs` supplies the hub. Regular routes are `app/play/<id>/page.tsx` for focus, shapes, stopgo, memory, hands, pencil, logic, kindness, story and math. Pirate Math includes addition. `features/bonus/BonusSection.tsx` lists both bonus routes. The sample contract is unlisted.
- Example save path: `app/play/focus/page.tsx` → `features/focus/FocusPlay.tsx` → `features/play/usePlaySession.ts` → `Play/PlayEndpoints.cs` → `Play/PlaySessions.cs`. The API checks the active child, deduplicates by session and sequence, scores with server answers, writes attempts and updates progress. `src/api/src/PipQuiz.Migrations/202612130200_Reports.cs` defines `report_activity` over owned sessions and attempts. `Reports/ProgressReport.cs` and `Reports/ReportEndpoints.cs` serve parent-only, verified, no-store summaries to `app/(app)/account/reports/page.tsx` and `features/reports/Dashboard.tsx`. Timing samples in `features/reports/activity.ts` and game stars are practice context only.
- `features/pip/PipProvider.tsx`, `PipHost.tsx`, `GameCoach.tsx`, `coaching.ts` and `pipConfig.ts` own the dock, lessons, idle prompts and coaching. API `Pip/PipServiceCollectionExtensions.cs` binds `Pip:AI`. `Pip/Intelligence/PipLanguageModel.cs` checks enablement and review. No shared Star Watch flag was found. Keep the demo outside those providers and the API proxy.
- `Auth/AuthEndpoints.cs` records household parent confirmation and handles account deletion. `Children/ChildrenEndpoints.cs` handles child deletion. See `src/api/src/PipQuiz.Migrations/{202611280200_Children,202612120000_Play,202612130200_Reports}.cs` for cascades. No per-child focus authorization, withdrawal, retention or deletion contract exists. Before live use, review notice and consent, access, export, retention, deletion, rollback and outstanding grants. The demo gate confers no real permission.
- Existing coverage includes `src/api/tests/PipQuiz.Api.Tests/{Auth/ParentModeTests,Children/ChildrenScopingTests,Play/PlaySessionTests,Progress/ReportTests}.cs` (`dotnet test` from `src/api`), `features/reports/report.test.ts` (Vitest) and `src/web/e2e/demo.e2e.ts` (Aspire, Mailpit and Playwright). The demo checks above require no live services.

## Original standalone demo decision and assumptions

Use the installed React, TypeScript, CSS Modules and Vitest toolchain. Serve a development story only on loopback with an explicit flag, outside the Next route tree. Reuse the responsive site navigation, theme, avatars, calendar utilities and a practice board. Use fixed profiles, simulated signup, parent authorization and unlock, a synthetic local calendar and a separate deterministic report fixture. Keep the family in the demo tab. Never import the household session, call the API, collect child data, run a mail flow or publish the demo. Live signup, navigation and Account stay unchanged.

- Sprout (7–9) still requires confirmation of age 7–8. Scout (10–12) cannot start the pilot. Only fictional profiles have exact ages here. Confirm a minimal eligibility signal before integration.
- No companion ZIP was supplied. The whole-round sequence and published half totals are fixed. Unspecified splits and the form order are illustrative. Demo dates are calendar labels in America/Detroit. Day 1 counts toward day 14. A 35-day window includes today and the prior 34 dates. Keep the original baseline when the early window lapses.
- Practice matches and durations are illustrative. Verify suitability and timing with educators. Real links require authenticated play. Local choices preview the destinations without sending a fictional profile to the product. The integrated pilot described above now exercises those destinations with a synthetic household.
