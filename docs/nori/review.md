# PipQuiz design review · December 15, 2026

**Local preview only.** Classic remains the default. Branch `redesign/nori-preview` starts at `7fa106c`. The reviewed application build is `e213e56`. No deployment, customer invitations or production traffic changes were made.

[Phone preview](home-390.jpg) · [Desktop preview](home-1440.jpg) · [Reference analysis and ownership](audit.md) · [Release prerequisites](../../src/RELEASE.md)

## Compare the designs

1. On a running PipQuiz instance, open `/?design=nori` for the new design. Use `&design=nori` when the page already has a query. Try the same tasks in each design, such as finding a math game, starting a level and checking progress.
2. Use **Give feedback on this design** in the guest or parent footer outside play. It opens `/contact?topic=design` and starts an editable message with “Design preview feedback”. Ask adults what felt easier or harder and which version they would choose. Leave out children's details. The test delivery reached local Mailpit.
3. Choose **Return to classic** to keep the current path, other parameters and fragment, or open `/?design=classic`. To use both versions side by side, use separate browser profiles. Tabs share a preference and pick up changes on the next page navigation.

This is an opt-in comparison for qualitative feedback. There is no random assignment, exposure logging or conversion tracking. A shared link can be forwarded. It grants no additional account access. Only explicit HTML visits set the session cookie `pq_design=nori`, separate from the remembered login and selected player. It is readable by the page for tab synchronization and contains no identity. A classic link clears it. Reopening a preview link selects Nori again. The site needs cookies to carry the selection between pages.

## Verification matrix

The separate local bundle `PipQuiz Nori Review/index.html` sits alongside this repository. It pairs 32 screens at 390, 768 and 1440 CSS pixels, 192 images checked for successful decoding. Desktop and tablet captures use a 960px viewport height and phones use 844px. All families are synthetic. The preview reports include a completed math level so data can differ across screenshots. The last two rows below have separate coverage.

| Routes, unchanged from classic | Evidence beyond paired screenshots |
| --- | --- |
| `/` including `#activities`, `#how-it-works`, `#for-parents` | First render, anchors, menu, tour, category, search, clear and signup link |
| `/about`, `/privacy` | Footer access and return to classic with query and fragment |
| `/blog`, `/blog/harder-puzzles-for-ages-seven-to-twelve` | Index and representative article rendered |
| `/contact` | Feedback prefill, unsent draft during a tab switch and local delivery |
| `/register`, `/verify` | Form layout and synthetic account verification through API and local mail |
| `/login`, `/recover`, `/reset-password` | Protected redirect, validation, recovery link, recovery and reset API with Mailpit |
| `/account` | Profile changes, parent unlock, settings and responsive panel layout |
| `/account/reports`, `/account/reports/export`, `/reports/unsubscribe` | Household and individual reports, profile selection, charts, export and mail preferences |
| `/hub?choose=1`, `/hub` | Player selection, daily suggestions and persistence through design changes |
| `/avatar`, `/scoreboard` | Studio gate, distinct progress and private scores |
| `/play/math`, `/play/focus`, `/play/shapes` | Scoring and saved results, Pip assistance, responsive silhouettes and touch layouts |
| `/play/memory`, `/play/logic`, `/play/pencil`, `/play/hands` | Route, game shell and layout checks |
| `/play/kindness`, `/play/stopgo`, `/play/story`, `/play/sample` | Route, game shell and layout checks |
| `/bonus/pattern-lab`, `/bonus/pips-math-puzzle` | Touch, keyboard, storage, replay, pause and voice controls as applicable |
| `/play/math?level=1`, `/play/focus?level=1` | Additional active-level preview captures. Completed math and revisited reports |
| `/account/focus`, `/star-watch` | Separate development pilot journey passed, including invitation deferral and completion. No paired pilot captures or production pilot enablement |

## Checks and findings

- In `src/web`, `pnpm build && pnpm typecheck && pnpm lint && pnpm test` passed with 197 tests across 34 files. Baseline had 186 tests. In `src/api`, `dotnet test` passed 262 tests. No API, schema, scoring, timer or deployment changes.
- Chrome via `pnpm test:e2e` in batches against local Aspire services and production web builds. The classic public suite passed 20 checks. The preview public and design suite passed 24. The preview family run passed 16 of 17 initially. Two signed-in home links had the same accessible name. After changing the closing action the remaining journey passed on rerun. All 14 preview selection and bonus checks passed again after the focus adjustment. The pilot ran separately in development.
- Independent browser review covered redirects, keyboard menu and tour focus return, back/forward navigation, enlarged text and cross-tab changes. Fixed mixed layouts across tabs and wrapping with enlarged text. Rechecked 200% root text size on home, registration, login and privacy. The final five-width scan at 320, 390, 768, 1024 and 1440 found no unexpected horizontal overflow. Automated axe checks on the 34 preview states at 320 and 1440 reported no violations for the selected WCAG A/AA rules.
- Shared local auth rate limits delayed fixture cleanup. Retried after the rate window and confirmed deletion of the affected disposable households. Avoid concurrent auth-heavy suites against one API.
- Five fresh local Chrome homepage loads per version at 390px, reduced motion, no throttling, 1.1s observation. Median LCP was 72ms on the baseline, 76ms on classic and 40ms on Nori. CLS was zero. Encoded JavaScript grew from 211,876 to 217,187 bytes for either design (+2.5%). Reading the preference in the root layout makes `/reports/unsubscribe` and `/star-watch` dynamic. Field performance including INP remains unmeasured.

For repeatable selection checks, point `PIPQUIZ_WEB_URL` and `PIPQUIZ_MAIL_URL` at the local test services described in [the setup guide](../../src/README.md). Run `pnpm test:e2e design.e2e.ts` and `PIPQUIZ_DESIGN=nori pnpm test:e2e demo.e2e.ts`. Omit the design variable for classic family checks. The variable only seeds the browser test context.

## Review and release

- [ ] Obtain design and product review on desktop, phone and tablet. Confirm keyboard, actual browser zoom, screen reader, physical touch and Safari behavior. Exercise a real session expiry in the target environment.
- [ ] Check existing asset permissions, privacy and legal review, mail delivery including recovery, proxy and cookie handling, and Railway release prerequisites. Record the current good deployment ID and configuration before any deployment. The source baseline is not a production deployment ID.
- [ ] Obtain explicit deployment approval. Smoke test both links on the intended host with synthetic profiles before sharing a preview. Confirm caches keep the two versions separate. Keep classic as the default and invite only the approved feedback group. Review responses and existing aggregate errors, login, game completion and report delivery signals where available. Decide on any default change separately.
- [ ] If the preview causes trouble, stop sharing the preview URL and use `?design=classic` for affected browsers. This clears only that browser's preference. For a site-wide rollback, restore the recorded previous web deployment through the existing release process and verify login, child selection, a saved level and a parent report. No data rollback is needed.

## Slice history

Use `git diff --name-status 7fa106c..HEAD` for the full path list. Audit `d53291b` and foundation `d3b8944` precede shell `5ed6b37`, marketing `fb188a8`, discovery `dfa10a0`, parent `63fd06a`, onboarding `1bb4c10`, child `593ea27` and Pip/video `d715dd0`. Integration and regression fixes run from `af5eed4` through `e213e56`.
