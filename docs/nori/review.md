# PipQuiz design review · December 15, 2026

**Local preview only.** Classic remains the default. Branch `redesign/nori-preview` starts at `7fa106c`. The independent launch build is `a8b7810`. No deployment, customer invitations or production traffic changes were made.

[Phone preview](home-390.jpg) · [Desktop preview](home-1440.jpg) · [Reference analysis and ownership](audit.md) · [Release prerequisites](../../src/RELEASE.md)

## Run the two sites

From `src/web`, install dependencies and run `pnpm build` once. With Docker running and the [local prerequisites](../../src/README.md) installed, run either command or both in separate terminals.

| Command | Local entry | Behavior |
| --- | --- | --- |
| `pnpm start:classic` | [Classic](http://localhost:3426/) | Always Classic |
| `pnpm start:nori` | [Nori](http://127.0.0.1:3428/) | Always Nori |

Use the exact hostnames. This lets the two designs keep separate login cookies in one browser. Each command takes a copy of the built web app and launches its own local Aspire host, API, migrations, disposable PostgreSQL and Mailpit. Wait for the API and web processes to start. Use the Mailpit link in that instance’s Aspire dashboard to confirm a synthetic account. The command prints its temporary AppHost directory. Running `aspire describe` in that directory also lists Mailpit. Ctrl+C in the corresponding terminal stops the instance. Accounts, scores and captured messages are temporary. Rebuild and relaunch the desired instance to review edits. A second run of the same design would compete for its fixed port.

### Comparison links and deployment

The existing web image accepts the server environment variable `PIPQUIZ_SITE_DESIGN` at runtime. Use these settings independently of the Playwright test variable `PIPQUIZ_DESIGN`.

| Setting | Result |
| --- | --- |
| `classic` or `nori` | Fixed version. Ignores the design cookie and URL override, with no switch button. Guest and parent footers offer design feedback. |
| Unset or `compare` | Nori by default. A full page visit to `/?design=classic` or **Return to classic** selects Classic for the browser session. `/?design=nori` switches back to Nori. |

On a comparison site the preference is shared across tabs. It contains only the design name. It grants no account access. Use a separate browser profile if a comparison site shares a hostname with an independent local site backed by a different API. Different ports alone do not isolate login cookies.

For an approved customer review, use distinct HTTPS hostnames and the [Railway deployment instructions](../../deploy/railway.md). Configure each web service with its own fixed setting and `API_URL`. For independent data and matching verification, recovery and report links, use separate environments with each API’s `Email__PublicBaseUrl` set to its own web origin. Keep production data out of test environments. To compare using one existing account and progress record, use the opt-in links on a single comparison site. Never share localhost, Aspire dashboard or Mailpit links with customers.

### Review with adults

Try the same tasks in both designs. Find a math game, start a level and locate its progress in the parent dashboard. Ask which part was easiest, where the reviewer hesitated and which version they would choose. Rotate the order between reviewers.

**Give feedback on this design** opens `/contact?topic=design` outside play for guests and parents on both dedicated sites and on the Nori comparison preview. The form asks for an optional ease-of-use rating and a written comment. The existing contact endpoint sends the design name and optional rating with the message. Regular contact requests stay separate. Child mode has no design prompt. Keep children’s names and personal information out of comments. This is an opt-in qualitative review with no random assignment, exposure logging or conversion tracking.

## Verification matrix

The separate local bundle `PipQuiz Nori Review/index.html` sits alongside this repository. It pairs 36 screens at 390, 768 and 1440 CSS pixels, 216 images checked for successful decoding. Desktop and tablet captures use a 960px viewport height and phones use 844px. All families are synthetic. Both sets of reports include a completed math level. Daily suggestions can vary. Only the final pilot row has separate coverage.

| Routes, unchanged from classic | Evidence beyond paired screenshots |
| --- | --- |
| `/` including `#activities`, `#how-it-works`, `#for-parents` | First render, anchors, menu, tour, category, search, clear and signup link |
| `/about`, `/privacy` | Footer access and return to classic with query and fragment |
| `/blog`, `/blog/harder-puzzles-for-ages-seven-to-twelve` | Index and representative article rendered |
| `/contact`, `/contact?topic=design` | Normal contact, unsent draft during a tab switch, validation, rating, version labels and delivery to each local inbox |
| `/missing-page` | HTTP 404 and working home link |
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
| `/play/math?level=1`, `/play/focus?level=1` | Paired active-level captures. Completed math and revisited reports |
| `/account/focus`, `/star-watch` | Separate development pilot journey passed, including invitation deferral and completion. No paired pilot captures or production pilot enablement |

## Independent launch checks

- Started both commands concurrently and reached both standalone sites. Each service used a separate API and Mailpit. Verified the delivery label, rating, email verification origin, account confirmation, child exclusion and parent unlock on both with disposable accounts.
- The production web build, TypeScript, lint and 200 unit tests passed. Five final browser checks passed on each fixed site, including family play, avatar and private progress, public pages, fixed design and feedback. Four switchable-site checks passed. Earlier integration batches also exercised touch coaching, reports, responsive account layouts, keyboard play, tour, Help and both bonus games.
- Five-width Nori scans covered 36 states and found no unexpected overflow. Automated axe checks at 320 and 1440 reported no violations in these Nori states. Classic small account links now use the existing dark purple link color. The five affected screens passed a repeat scan. Classic decorations extend slightly outside some boxes, including the homepage steps and bonus game selector. At 320px the document remains 320px wide and the controls stay in view.
- Dedicated tests use `PIPQUIZ_SITE_DESIGN=classic` or `nori`, the matching `PIPQUIZ_WEB_URL` and `PIPQUIZ_MAIL_URL`, and `pnpm test:e2e site.e2e.ts footer.e2e.ts` in `src/web`. Run `demo.e2e.ts` against disposable environments only. The standalone launcher requires a prior build.
- Stop sharing a problematic dedicated site and restore its prior web deployment or restart its web service with `PIPQUIZ_SITE_DESIGN=classic`. Changing the URL parameter has no effect on a fixed site. Leave the other deployment and both databases intact.

## Railway image checks · December 15, 2026

Built the web Docker image locally from a clean Git archive of `c69f999` using the Railway build context at `src/web`. The image used a disposable local API and Mailpit. Classic and Nori shared one family account during the comparison check.

- All 32 selected Playwright tests passed. The comparison site passed 28 checks covering design selection, navigation, tour, Help, bonus games, weekly household reports, remembered sessions, family progress and responsive keyboard play. Each fixed site passed two checks covering design selection and feedback.
- In a separate browser check, the same child switched from Classic to Nori, completed a Pirate Math level and returned to Classic with three stars. The reports API returned HTTP 403 in child mode. After one parent unlock, both designs showed three correct answers.
- A separate Nori feedback submission reached Mailpit with the design name, rating and comment. The comparison links returned private, no-store responses locally.

These checks cover the local image. Before sharing the preview, verify the deployed host, existing sessions, cache behavior and live email delivery using a test family. The release checklist below remains open.

## Earlier comparison build checks and findings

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
