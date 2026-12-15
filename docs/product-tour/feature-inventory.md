# Claim check

Paths are relative to src/web/src or src/api/src/PipQuiz.Api. Names in the last column identify the demonstration or the limit of the claim.

| Feature | Status | Evidence | Chapter | What to say and check |
| --- | --- | --- | --- | --- |
| Public home and bonus play | Implemented | app/(marketing)/page.tsx, features/bonus/BonusSection.tsx, app/bonus/pattern-lab/page.tsx | welcome, closing | Pattern Lab can be tried as a guest. Guest saves stay in that browser. |
| Email, ownership, selection | Implemented | features/auth/{RegisterForm,VerifyEmailNotice}.tsx, features/children/{ChildrenSection,ChildCard,AgeBandPicker}.tsx, Children/ChildrenEndpoints.cs | games | Parent confirms email, adds child, selects Play as. Sprout 7–9, Scout 10–12. No child password. |
| Choice and difficulty | Implemented | app/(app)/hub/page.tsx, features/play/ActivityPage.tsx, Progress/DailyPlan.cs | games | Today offers a pair. All activities lists games. Pick a ready level. |
| Match and retry | Implemented | Content/shapes/sprout-level-1.json, features/shapes/ShapesPlay.tsx, Play/Scoring.cs | gameplay | Miss pentagon, then choose triangle, square and pentagon. One miss yields two stars. |
| Break and help | Implemented, configurable | features/play/PlayCard.tsx, features/pip/{GameCoach,ChildPanel}.tsx, features/pip/lessons/Lesson.tsx, Content/math/sprout-level-1.json | gameplay, pip | Break then Ready. With coaching on, ask for a clue and see an addition lesson. Conversations are optional. Avoid promises about AI, speech or microphone access. |
| Stars and badge | Implemented | Play/{PlaySessions,Scoring,Rewards/UnlockGranter}.cs, features/progress/Rewards.tsx | rewards | Counting with one hint and three correct answers gives two stars and First Math. Four total. Replay keeps the best. |
| Avatar and private totals | Implemented | Avatar/Studio.cs, Progress/Scoreboard.cs, features/progress/Scoreboard.tsx | rewards | Family stars stay in the household. Studio needs 24 best stars plus Math, Memory and Kindness clears. |
| XP, public ranks and learning outcomes outside play | Absent or unverified | Progress/ProgressEndpoints.cs, README.md | none | Omit these claims. |
| History and skill breakdown | Implemented | Reports/{ProgressReport,ReportEndpoints}.cs, features/reports/{Dashboard,Insights}.tsx | progress | Switch to parent with a password, open View progress, select child and last 30 days. Six puzzles, seven answers, 86% rounded. |
| Weekly email | Implemented, delivery depends on deployment | Reports/WeeklyMail.cs, features/reports/Settings.tsx, tests/PipQuiz.Api.Tests/Progress/ReportTests.cs | parents | Off by default. Pick profiles and schedule, save, preview, uncheck to stop. Never request delivery in the demo. |
| Tour entry and player | Implemented in v1 | components/{Shell,SiteNav}.tsx, features/tour/{Tour,TourButton}.tsx, app/play/layout.tsx | all | Desktop header and mobile menu lead to the tour. Active games exclude the player. |
