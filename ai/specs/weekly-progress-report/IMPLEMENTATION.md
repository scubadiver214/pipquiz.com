# Parent reports · local review

## Try it

Apply [migration 202612130200](../../../src/api/src/PipQuiz.Migrations/202612130200_Reports.cs) before starting the updated API and web app. Use a disposable verified household in [local Aspire](../../../src/README.md) with Mailpit. The worker runs inside the API.

1. Complete a level, take a break and try a hint. Open **Account**, switch to parent with your password, then choose **View progress**.
2. Choose one profile or the whole household. Change the reporting period, explore a day and select a skill to open a game. Choosing **Play as** returns the browser to child mode and locks parent views.
3. Under **Notifications & Progress Reports**, save a time zone and choose profiles. The default is Sunday at 8 AM local time, with delivery off. Choose one household email or one per child. Save settings before previewing or sending a test.
4. Check the local Mailpit inbox. Follow the dashboard link to the same dates. Use the unsubscribe link and confirm. Reopen settings to verify that the subscription is off.

## How to read the numbers

| Measure | Calculation and limits |
| --- | --- |
| Dates | The saved time zone takes precedence. The browser zone supplies the initial default. Dates include both endpoints, from local midnight to the next midnight after the final day. The default dashboard period includes today. Custom dates start in 2000 or later. |
| Weekly email | The seven complete local dates before the scheduled day. A Sunday report covers the preceding Sunday through Saturday. Preview and test use the seven full dates before today. A skipped local time moves to the first valid minute. A repeated time uses the standard-time occurrence. |
| Comparison | Compare the same number of preceding calendar days. All time starts with the earliest recorded activity and has no previous period. Current and newly created periods may be partial. Missing comparison data is left blank. Weekly rows group backward from the selected end date and show weeks with activity. |
| Games and levels | Count distinct catalog sessions with activity in the period. A resumed session counts once within that period. A completed session counts on its completion date. Expired, unfinished starts indicate possible abandonment. Resuming can change that status. Latest and highest levels and best stars refer to the selected period. |
| Answers | Count server-scored attempts, including genuine retries. Exclude hint actions from the denominator. An identical sequence retry is already deduplicated by play. An advancing correct answer counts as a solved item. Attempts per solve include preceding misses for that item. |
| Independence | Count correct answers with no recorded game hint since the previous correct answer. This describes the game hint button and charged hints. It cannot establish whether a parent or another person helped. |
| Timing | Count visible, unpaused play in short samples, with a maximum of 30 active seconds after the last key or pointer input. Time is attributed to the sample end. Active time is an estimate. Missing or older samples cannot be reconstructed. Breaks and returns come from pause and resume actions. |
| Bonus games | Include distinct signed-in Pattern Lab finishes as solved puzzles. Omit their duration, answer rate and regular level counts. Exclude guest play, the sample board and device-only Pips Math Puzzle saves. |
| Pip | Count accepted clues and visual explanations separately. Count a solved problem once even if both were used. Count encouragement and suggested breaks that appeared. Missing or expired history limits coverage. |
| Practice suggestions | Require at least three answers in one game. Use the lowest measured accuracy, then hint count. A recorded improvement can suggest another round. Otherwise choose a hint-aware suggestion, a new challenge or an activity objective. |

## Where the work lives

- [API and access checks](../../../src/api/src/PipQuiz.Api/Reports/ReportEndpoints.cs) handle summary, preferences, sample collection, preview, test and unsubscribe. Category and game details arrive in the same scoped summary response.
- [PostgreSQL](../../../src/api/src/PipQuiz.Migrations/202612130200_Reports.cs) computes daily and weekly summaries on demand. The [shared reader](../../../src/api/src/PipQuiz.Api/Reports/ProgressReport.cs) supplies both the dashboard and email. Register the educational category and objective for a new game in `Skill.For`.
- [Activity sampling](../../../src/web/src/features/reports/activity.ts) listens to the shared game channel. [Parent Dashboard](../../../src/web/src/features/reports/Dashboard.tsx) uses the same parent session as Account.
- [Weekly delivery](../../../src/api/src/PipQuiz.Api/Reports/WeeklyMail.cs) checks due schedules every ten seconds and catches up the latest missed week. PostgreSQL serializes claims. Each non-test delivery is unique per household, target and reporting end date. A settings revision invalidates older queued work.
- Known temporary failures retry after 1, 3 and 9 minutes. Failed or uncertain handoffs are recorded in `report_mail`. Review `failed` and `unknown` rows with the provider before considering any resend. A stale in-flight claim becomes unknown. This avoids automatically sending a second copy when acceptance is uncertain.

## Verification

Use [API integration tests](../../../src/api/tests/PipQuiz.Api.Tests/Progress/ReportTests.cs), [web unit tests](../../../src/web/src/features/reports/report.test.ts) and the [weekly browser checks](../../../src/web/e2e/demo.e2e.ts). The two browser cases require the existing local API, PostgreSQL, web app and Mailpit. Set `PIPQUIZ_WEB_URL` and `PIPQUIZ_MAIL_URL` when using different ports.

For public rollout, review the [privacy decisions](PLAN.md#10-security-privacy-and-child-protection), migrations, retention, mail configuration and [release checklist](../../../src/RELEASE.md). The development log sender is unsuitable for reports. Use Mailpit locally.

### Local results on December 13, 2026

| Check | Outcome |
| --- | --- |
| API build and PostgreSQL 17 suite | Build passed with zero warnings or errors. All 214 tests passed, including 10 report cases. |
| Web type check, lint, Vitest and production build | Passed. 113 tests passed in 21 files. |
| Full Chrome suite | 17 passed, including both weekly email formats. |
| Final report scenarios | Both passed again after adding email link navigation and checking that preview and test are disabled until preferences are saved. The tests cover profile switching, date filters, a completed math level, a break, a skill drill-down, password confirmation, locking, unsubscribe and accessible control names at 320, 768 and 1280 pixels. |
| Scheduled Mailpit delivery | A local, disposable profile with three correct answers in four attempts produced one scheduled email with 75% accuracy and a future delivery date. |
| SMTP recovery | A separate local instance encountered a refused connection. The job stayed pending. After starting Mailpit and advancing the retry due time, a repeated scheduling pass produced one message after two attempts. |

[Desktop screenshot](dashboard.png) from the automated check. The test completes a game in under one second, so the displayed duration rounds down to zero. Local test databases and inboxes were disposable. No live mail, real child records or production deployment were used. Chrome viewport checks do not establish physical device, Safari or screen reader coverage.
