# Parent Dashboard and Weekly Progress Reports

All 32 items from the [feature plan](PLAN.md) are implemented for local review as of December 13, 2026. See the [implementation and verification notes](IMPLEMENTATION.md) and [dashboard screenshot](dashboard.png). Production deployment and live email delivery remain separate release checks.

Reuse the existing [play records](../../../src/api/src/PipQuiz.Migrations/202612120000_Play.cs), [game events](../../../src/web/src/features/pip/gameEvents.ts), [Pip assistance history](../../../src/api/src/PipQuiz.Migrations/202612130100_PipLearning.cs), [family scoreboard](../../../src/web/src/features/progress/Scoreboard.tsx) and [email sender](../../../src/api/src/PipQuiz.Api/Email/IEmailSender.cs).

## 1. Define reporting and privacy rules

- [x] Finish section 10 of the plan. Decide how parents access reports on shared devices, which data to keep, when to delete it and how those rules apply to saved summaries and queued emails.
- [x] Define the reporting week, time zone boundaries, comparison periods and how to handle a partial week or missing history.
- [x] Define how to count sessions, retries, accuracy, active time, voluntary breaks, abandonment and independent solves. Document which metrics can be calculated from existing records.
- [x] Decide how to handle bonus games. Pattern Lab saves signed-in finishes on the server. Pips Math Puzzle saves progress on the device. Keep guest play separate from household reports.

## 2. Collect missing data and calculate progress

- [x] Extend the shared game events to persist missing reporting data across games. Capture active and idle intervals, breaks and returns, abandoned sessions, difficulty changes and assistance outcomes where available.
- [x] Associate events with the correct child, session, game, skill and timestamp. Reject invalid or duplicate events and use server-verified results for scores.
- [x] Add game metadata for educational categories, skills and learning objectives so new activities appear in reports without dashboard code changes.
- [x] Add PostgreSQL migrations for missing events and daily and weekly summaries. Respect existing Pip history settings and retention limits.
- [x] Build one calculation service for the dashboard and email. Include prior-period comparisons and distinguish missing data from zero activity.
- [x] Add parent-only API endpoints for household summaries, individual children, categories and games. Check household ownership on each request.

## 3. Build the Parent Dashboard

- [x] Add a dashboard link in Account, a household summary and a child selector. Show each child's progress over time without ranking siblings.
- [x] Support Today, Last 7 days, Last 30 days, Last 90 days, All time and custom dates.
- [x] Show total and active learning time, games played, puzzles completed, questions answered, accuracy, levels completed, skills practiced, learning days, consistency, achievements, avatars and rewards.
- [x] Add trend lines, category bar charts, a learning calendar and an achievement timeline. Let parents open a category to see the games behind it.
- [x] Add expandable game details with educational purpose, sessions, time played, current and highest level, personal bests, accuracy trends, hints, independent solves and recent achievements.
- [x] Show average active session length, completion and abandonment rates, breaks and returns, attempts before success and changes in hint use. Describe observed behavior without clinical conclusions.
- [x] Summarize Pip's clues, explanations, demonstrations, encouragement, suggested breaks and problems solved after help. Link to the existing parent conversation history.
- [x] Add **What to Practice Next** using recorded activity and trends. Explain when there is too little data to recommend an activity.
- [x] Support existing themes, phone, tablet and desktop layouts, keyboard navigation, accessible chart descriptions, loading states and meaningful empty states.

## 4. Add parent controls and weekly email

- [x] Add **Notifications & Progress Reports** to Account with saved preferences. Leave reports off until a parent opts in. Send only to the verified parent address.
- [x] Let parents choose children, a combined household email or separate emails, delivery day, local time and time zone. Default to Sunday at 8:00 AM local time after opt-in.
- [x] Build a weekly email with a greeting, date range, activity totals, prior-week comparison, skills, accomplishments, improvements, consistency, Pip highlights and practice suggestions.
- [x] Use encouraging language for quiet weeks. Exclude transcripts and sensitive details. Link to the dashboard, preferences and unsubscribe action.
- [x] Add a sample preview and test email that leave the recurring schedule unchanged.
- [x] Implement secure unsubscribe links that stop reports without changing the parent's account.

## 5. Schedule and deliver reports

- [x] Add a durable background worker to generate and send reports without an open browser. Schedule in the parent's time zone and handle daylight saving changes.
- [x] Recheck opt-in, verified address and selected children before sending. Skip canceled reports and deleted profiles.
- [x] Record delivery history and failures. Retry temporary failures and prevent duplicate reports when a job runs twice or a worker restarts.

## 6. Verify before enabling delivery

- [x] Test calculations with known sessions, retries, idle time, breaks, assisted solves, empty weeks and date boundaries. Confirm the dashboard and email agree for the same child and week.
- [x] Test household isolation, deleted profiles, history retention, unverified addresses, opt-out and unsubscribe while a report is queued.
- [x] Test combined and individual emails in local Mailpit, including preview, links, scheduling, delivery failures and duplicate prevention.
- [x] Check profile switching, date filters, chart accessibility and responsive layouts in the browser. Record results and remaining [release checks](../../../src/RELEASE.md).
