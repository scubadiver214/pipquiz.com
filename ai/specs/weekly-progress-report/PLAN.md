# PipQuiz – Parent Dashboard & Weekly Progress Reports

## 1. Objective

Design and implement a comprehensive Parent Dashboard within PipQuiz.com that allows parents to monitor, understand, and actively support their children's educational development.

PipQuiz is designed to help children develop stronger attention, memory, problem-solving, and learning skills through interactive educational games.

The dashboard should provide meaningful, actionable insights without overwhelming parents with unnecessary data. It should emphasize individual growth, effort, consistency, confidence, and progressive learning rather than simply measuring academic performance.

Additionally, parents should have the option to receive a personalized weekly email report summarizing their children's progress.

## 2. Planning and Architecture

Before implementing any functionality:

- Review the existing application architecture, database schema, authentication, account management, game mechanics, and scoring systems.
- Identify existing game telemetry and progress-tracking capabilities.
- Identify gaps in the data currently being captured.
- Reuse existing components, services, libraries, and architectural patterns wherever possible.
- Create a detailed implementation plan broken into independently deliverable slices of work.
- Delegate independent workstreams to specialized subagents where supported.
- Identify dependencies, database migrations, API contracts, security requirements, and acceptance criteria.

Do not introduce redundant services or unnecessarily refactor existing functionality.

## 3. Parent Dashboard

Create a dedicated **Parent Dashboard** accessible through the parent Account section.

The dashboard should support multiple children associated with a single parent account, allowing parents to switch between individual children or view a household-level summary.

### Dashboard Overview

Display the following key performance indicators:

- Total learning time.
- Active learning time.
- Games played.
- Puzzles completed.
- Questions answered.
- Answer accuracy.
- Levels completed.
- Skills practiced.
- Achievements unlocked.
- Avatars and rewards earned.
- Learning days and consistency.
- Improvement compared to previous periods.

Provide configurable reporting periods:

- Today.
- Last 7 days.
- Last 30 days.
- Last 90 days.
- All time.
- Custom date range.

### Learning Progress

Create interactive charts and visualizations illustrating progress across educational categories:

- Mathematics.
- Reading and vocabulary.
- Memory.
- Logic and reasoning.
- Problem-solving.
- Pattern recognition.
- Spatial reasoning.
- Attention-building activities.

Educational categories should be extensible and driven by game metadata rather than hardcoded into the dashboard.

Allow parents to drill down into each category to better understand their child's strengths and opportunities for improvement.

### Attention and Engagement Insights

Because one of PipQuiz's primary goals is to help children strengthen their attention skills, introduce behavioral engagement metrics based on observable gameplay activity.

Track and visualize:

- Average active learning session duration.
- Changes in session duration over time.
- Activity completion rates.
- Frequency of voluntary breaks.
- Persistence when encountering challenging problems.
- Number of attempts before successfully solving a problem.
- Frequency of hints requested.
- Ability to solve similar problems independently over time.
- Frequency of abandoned activities.
- Return engagement following a break.

Distinguish active learning time from idle browser time.

These metrics must be presented as observable learning behaviors, not clinical assessments, ADHD diagnoses, or definitive measurements of a child's attention span.

Do not compare children against one another.

### Individual Game Performance

Allow parents to drill down into individual educational games.

For each game, display:

- Number of sessions.
- Total time played.
- Current difficulty level.
- Highest level achieved.
- Accuracy over time.
- Personal best scores.
- Historical performance.
- Skills being developed.
- Hints requested.
- Improvements in independent problem-solving.
- Recent achievements.

Provide a concise explanation of the educational purpose of each game so parents understand the value of the activity.

## 4. Pip Interaction Insights

Integrate Pip, the animated educational companion, into the Parent Dashboard.

Summarize how Pip has supported the child's learning experience, including:

- Educational hints provided.
- Instructional explanations delivered.
- Math visualization demonstrations.
- Encouragement provided during challenging activities.
- Breaks suggested.
- Problems successfully solved following assistance.
- Changes in reliance on hints over time.

Where conversation history is already supported, provide authorized parents with access through the existing account functionality.

Do not interpret conversations as psychological assessments or generate unsupported conclusions about a child's emotional state.

## 5. Personalized Learning Recommendations

Introduce a recommendation section titled **What to Practice Next**.

Based on demonstrated performance, recent activity, and historical trends, generate actionable recommendations for parents.

Examples:

- Shelby is becoming more comfortable with addition. Consider introducing subtraction activities next.
- Your child is showing improvement in pattern recognition.
- Memory games may be a helpful activity to practice this week.
- Your child is completing more puzzles without requesting assistance.
- Shorter learning sessions appear to have higher completion rates.

Recommendations should be grounded in actual recorded activity.

Where insufficient data exists, communicate that more gameplay is needed before meaningful recommendations can be provided.

If an LLM is used, provide it with structured, aggregated metrics, minimize personal information, and prevent it from inventing statistics or making medical or psychological claims.

## 6. Weekly Parent Email Reports

Implement an optional automated weekly progress report delivered to the parent's verified email address.

### Email Preferences

Add a **Notifications & Progress Reports** section within Account Settings.

Allow parents to configure:

- Enable or disable weekly progress reports.
- Select which children to include.
- Preferred delivery day.
- Preferred delivery time.
- Time zone.
- Combined household report or individual child reports.
- Preview a sample report.
- Send a test email.

Weekly email reports must be disabled by default and require explicit parental opt-in.

Parents must be able to unsubscribe at any time without affecting their PipQuiz account.

Default delivery, after opting in, should be Sunday morning at 8:00 AM in the parent's configured time zone.

### Weekly Report Content

Each report should include:

- A personalized greeting.
- Reporting period.
- Learning activity summary.
- Comparison with the previous week.
- Educational skills practiced.
- Notable accomplishments.
- Areas of improvement.
- Engagement and learning consistency trends.
- Pip-assisted learning highlights.
- Recommended activities for the upcoming week.
- A link to the full Parent Dashboard.
- Notification preferences and unsubscribe links.

Use positive, encouraging language. Avoid framing inactivity or challenging subjects as failures.

Never include complete child conversation transcripts or unnecessarily sensitive information in email reports.

### Example Weekly Email

**Subject: Your Weekly PipQuiz Learning Report – Look What Shelby Accomplished!**

Hi Matt,

It's been another exciting week of learning and discovery on PipQuiz!

Here's a look at Shelby's learning adventure this week.

**This Week at a Glance**

- Learning time: 1 hour and 24 minutes.
- Games played: 12.
- Puzzles completed: 38.
- Answer accuracy: 86%.
- Learning days: 5.
- New achievements: 3.

**Look at That Progress!**

- Math accuracy improved from 75% to 86%.
- Average active session duration increased from 8 to 12 minutes.
- Shelby completed more puzzles without requesting hints.

**A Little Help From Pip**

Pip provided six educational hints and helped explain four challenging math problems using interactive visualizations.

**What to Practice Next**

This upcoming week, consider exploring subtraction puzzles and memory-matching games to build upon Shelby's recent progress.

Every little step is a big part of the learning adventure!

Keep up the great work!

Your friends at PipQuiz

*View Full Parent Dashboard | Manage Email Preferences | Unsubscribe*

## 7. Dashboard Design and User Experience

The Parent Dashboard should be polished, professional, approachable, and consistent with the PipQuiz brand.

Unlike the children's gaming interface, the parent experience should resemble a modern educational analytics platform.

Design requirements:

- Fully responsive across desktop, tablet, and mobile devices.
- Clean, accessible data visualizations.
- Summary cards with meaningful metrics.
- Interactive line charts for historical progress.
- Bar charts for educational categories.
- Learning activity calendar.
- Achievement timeline.
- Expandable individual game performance cards.
- Child profile selector.
- Accessible colors, typography, and chart descriptions.
- Loading skeletons and meaningful empty states.
- Support existing application themes.

Use Pip sparingly within the dashboard to celebrate accomplishments or explain unfamiliar metrics.

Avoid excessive animations, unnecessary visual clutter, or distracting effects.

## 8. Data Collection and Telemetry

Introduce a standardized, extensible game telemetry system that can be consumed by all existing and future PipQuiz games.

Potential events include:

- GameSessionStarted
- GameSessionCompleted
- GameSessionAbandoned
- QuestionPresented
- QuestionAnswered
- QuestionAnsweredCorrectly
- QuestionAnsweredIncorrectly
- HintRequested
- HintProvided
- LevelCompleted
- DifficultyChanged
- AchievementUnlocked
- BreakStarted
- BreakCompleted
- PipInteractionStarted
- PipInstructionProvided
- PipAssistedProblemCompleted

Each event should include appropriate identifiers, timestamps, game metadata, educational skill classifications, and relevant contextual information.

Implement a reusable telemetry SDK, service, or hook so new educational games automatically integrate with the Parent Dashboard.

Avoid requiring every game to implement its own analytics infrastructure.

Prevent duplicate events, validate incoming data, and do not trust client-generated scores without appropriate validation.

## 9. Backend and Infrastructure

Extend the existing application architecture to support:

- Parent dashboard API endpoints.
- Child-specific progress aggregation.
- Historical learning statistics.
- Daily and weekly metric snapshots.
- Notification preferences.
- Email templates.
- Background report generation.
- Scheduled email delivery.
- Email delivery history.
- Retry and failure handling.
- Secure unsubscribe tokens.
- Idempotent report generation and delivery.

Use PostgreSQL for durable persistence if consistent with the existing application architecture.

Leverage the existing .NET Aspire infrastructure, where applicable, to orchestrate any required background workers and supporting services.

Introduce an abstraction for email delivery so the application is not tightly coupled to a single email provider.

Ensure email reports are generated and delivered by a durable background process rather than relying on a browser session or long-running HTTP request.

Weekly report calculations should use the same aggregation logic as the Parent Dashboard to ensure consistency.

## 10. Security, Privacy and Child Protection

Because PipQuiz serves children, privacy must be a foundational architectural consideration.

### Parent access

- Require a signed-in household, a verified address and a fresh password check to open reports. Keep the ten-minute access key in page memory. Bind it to the household and current password stamp. Lock on request, timeout or page exit. Never put it in a URL, cookie or browser storage.
- Scope the list of children, reporting queries, selected profiles and email recipients to that household. Never rank siblings. Expose only summary data. Link back to the existing Account history for individual conversations.
- Treat timing and interaction samples as estimates. Accept them only for the active child's session. Derive answers, stars, clears and help outcomes from server records. Never send response bodies, prompts, transcripts or raw input to reporting.
- Show observable activity. Avoid medical interpretations, unsupported inferences and comparisons between children. Use recorded counts for practice suggestions. No external model is involved.

### Storage, consent and deletion

- Weekly email is off until a verified parent explicitly opts in. Scheduling, preview and test delivery use saved profiles. A test is an explicit one-time send to the verified address. It does not turn on recurring delivery.
- Keep added timing samples and delivery metadata for up to 90 days with hourly cleanup. No report body is stored in the queue. The existing game history keeps its existing lifetime. Daily and weekly summaries are computed from the underlying records when requested.
- Respect the per-child Pip history setting and its 7, 30 or 90 day limit. Exclude expired or disabled history. Clear associated Pip prompts and help records when the parent clears all history. Child deletion cascades through samples, subscriptions and individual mail jobs. Household deletion also removes settings and household jobs.
- Recheck consent, profile selection, revision and verification immediately before dispatch. Never substitute a new profile for a removed one. A changed schedule cancels pending jobs. Once handed to the provider, an email cannot be withdrawn.
- Open the unsubscribe link on a confirmation page. The opaque token travels in the URL fragment and is submitted only after confirmation. It authorizes stopping reports only. Re-enabling after opting out issues a new token.

These are implementation decisions for local review. See the [checklist](TODO.md), [metrics and verification](IMPLEMENTATION.md) and [release requirements](../../../src/RELEASE.md).
