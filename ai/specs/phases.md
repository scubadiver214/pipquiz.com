# PipQuiz — phases

Phase 0 is the written plan. Later phases are the build. A phase is done only when its checkboxes are true and the verification line names commands that were actually run.

```text
0 Plan
  → 1 Scaffold
      → 2 Design shell
            → 3 Parent auth
                  → 3b Email verification
                  → 4 Child profiles
                        → 5 Play contract
                              → 6 Hub and daily plan
                        → 7 Focus ─────────────┐
                        → 8 Memory             │
                        → 9 Logic              │
                        → 10 Math              ├─ parallel, separate folders
                        → 11 Kindness          │
                        → 12 Story             │
                        → 13 Pencil/hands/shapes
                        → 14 Stop & Go         │
                        → 17 Mascot reactions ─┘
                        → 20–26 Pip companion (after 4, can overlap 5; not on /play)
                        → 15 Scoreboard (after 6, can overlap 7–14)
                              → 16 Avatar Studio
                                    → 18 A11y pass
                                          → 19 E2E and production gate
```

**Local review · 2026-12-12.** The user requested one review after all remaining slices. The numbered plan through 26 is implemented. The live hosting check remains open. See [RELEASE.md](../../src/RELEASE.md).

## Admin emails · 2026-12-27

- [x] Migration `202612271800` stores admin emails and seeds `jesfdavis@gmail.com`
- [x] Local `admin_emails` contains that address
- [ ] Railway migrations service applies `202612271800` on the next production migrate

## Support queue redesign · 2026-12-27

- [x] Staff `/admin/support` is a two-pane inbox: unread list, thread, reply, pin, archive
- [x] Newest conversations and newest messages sit at the top
- [x] Parent `/contact` inbox is unchanged

Plan: [support-queue/plan.md](support-queue/plan.md). Local checks are in [support-queue/phases.md](support-queue/phases.md). Railway still needs migration `202612270000`.

## Hint narration defaults · 2026-12-23

- [x] Existing player profiles that still have the old muted defaults play Hint me narration when the parent has not turned sound off.

Hint me narration stays silent unless the child’s Sound, Pip Sound, and Pip Narration are all on. Local Heide had Sound on and the two Pip switches still false from the old defaults, which produced “Pip narration is off for this player.” Migration `202612240000` turns those switches on for existing rows and keeps the new defaults on. After the local migration, Heide’s preferences read true, Story Dock Hint me fetched the hint clip, and the lesson showed Mute. Production still needs that migration deployed.

| Check | Result |
| --- | --- |
| `dotnet test … --filter FullyQualifiedName~TeachingSoundMigrationTests\|FullyQualifiedName~PipLearningTests\|FullyQualifiedName~ChildrenCrudTests` | 15 passed |
| Local migration `202612240000` against Aspire Postgres | Heide, Greta, Alex, and Sam `sound_on` true; Heide and Greta Pip sound and narration true |
| Browser, Heide `/play/story?level=1` Hint me | Mute visible; `/speak/story-hints-85146da6cb22.mp3` 200; no “Pip narration is off” line |

## Play chrome spacing · 2026-12-23

- [x] Story Dock and the other shared play screens sit closer to the header and the play card, without a tall empty band around the level crumb.

The play crumb used a 64px link, the game wrapper used `clamp(1rem, 4vw, 3rem)` margins, and the play card used `clamp(2rem, 7vw, 5rem)` margins. On Story Dock Level 1 at 1010×760 that left 40px above the crumb and 71px between the crumb and the card. The crumb link is now 48px, the game margin is 8px 0 12px, and the card margin is 8px auto 16px. Measured gaps after the change: 8px from the header to the crumb and 8px from the crumb to the card, on Story Dock, Pirate Math, and Focus Find. The same 8px gaps held at 390px. Hint still opened the Story Dock lesson. Break and Ready still returned to the item. The Story Dock crumb still opened the level list.

| Check | Result |
| --- | --- |
| Browser, `http://localhost:51338/play/story?level=1` | crumb gaps 8px / 8px; Hint, Break, Ready, and the Story Dock link worked |
| Browser, `/play/math?level=1` and `/play/focus?level=1` | same 8px gaps |
| Browser, Story Dock at 390×844 | same 8px gaps, no sideways scroll |
| `pnpm lint` in `src/web` | exit 0 |

## Review fixes · 2026-12-16

- [x] Password change requires the current password and a matching confirmation. Delete requires the parent password.
- [x] Specs name Sprout as ages 7–9 and Scout as ages 10–12. Star Watch copy uses that Sprout band.
- [x] The classic header no longer shifts Account when someone is signed in.
- [x] The Nori child menu does not include Focus & Growth.

| Check | Result |
| --- | --- |
| `dotnet test … --filter AccountTests\|ParentModeTests` | 13 passed |
| `pnpm exec tsc --noEmit` in `src/web` | exit 0 |

## Parent progress export · 2026-12-14

- [x] Verified parents can open `/account/reports/export`, compare games, see a practice timeline, group a table by game, skill, or week, and download a CSV of the counts.

| Check | Result |
| --- | --- |
| `pnpm exec vitest run src/features/reports/exportView.test.ts` | 4 passed |
| `pnpm exec tsc --noEmit` in `src/web` | exit 0 |
| `dotnet test … --filter ReportTests` | 10 passed |

The page was not opened in a browser. No local site was running.

## Open bug fixes · 2026-12-14

- [x] Mailed links whose configured host is `pipquiz.com` use `www`. This app 308s that host to `www`.
- [x] Rate limits use one client address. A direct caller cannot invent `X-Forwarded-For`. A private-network peer is trusted one hop.
- [x] Production refuses to start without `DataProtection:CertificatePem`. A second host with the same database and certificate still accepts the cookie.
- [x] `pipquiz-main.png` canvas is transparent. Both copies match.
- [ ] Apex DNS still 404s `/verify`. The forwarder is not this app.

| Check | Result |
| --- | --- |
| `pnpm exec vitest run src/server/clientIp.test.ts src/server/apexHost.test.ts src/app/api/[...path]/route.test.ts` | 10 passed |
| `dotnet test … --filter RateLimitTests\|EmailConfigurationTests\|Production_does_not_start_without_a_data_protection_certificate` | 18 passed |
| `dotnet test … --filter A_new_production_host_accepts_the_previous_hosts_cookie` | 1 passed |
| `pnpm exec tsc --noEmit` in `src/web` | exit 0 |
| `dotnet test` excluding `RateLimitTests` (already run above) | 254 passed |

## Pip companion

[Prompt 20](prompts/20-pip-companion.md) covers slices 20–26. Earlier checks below describe the state when each foundation was built.

- [x] Slice 20 — sticker, poses, one mount, placement

Slice 20, 2026-12-06. The signed-in layout mounts one `PipHost`. It shows a child only when one is selected. Poses are CSS transforms of the whole picture. "Not now" hides Pip until the next full load. A clipping frame keeps the entrance inside the viewport. Later the same day the picture changed from the favicon PNG to `assets/pip-mascot.svg`, served at `/brand/pip-mascot.svg`. The favicon file was left as it was. The hide control then changed from “Not now” to “Pip is here to help. Hide for a quiet screen.”

- [x] Slice 21 — bubble, typewriter, replies
- [x] Slice 22 — when Pip may appear
- [x] Slice 23 — tables, catalog, API

Slice 23, 2026-12-06. Migration `202612061800` adds preferences, conversations, messages, and events. Pip’s lines come from a server catalog. The client cannot send the words Pip says. History off still returns lines and stores nothing. Another household’s child is 403. An unknown id is 404. Deleting a child cascades the Pip rows. `builder.AddPip()` registers the rate-limit policy before the app is built, and does not replace the auth rejection handler.

Verification, run on 2026-12-06:

| Command or check | Result |
| --- | --- |
| `dotnet test` in `src/api` | Passed 116, failed 0. That includes the 12 Pip tests |
| Catalog line edited to include “wrong”, then `dotnet test --filter FullyQualifiedName~PipCatalogTests.The_catalog` | Failed: `goodbye uses a banned phrase.` The word was removed and the full suite passed |
- [x] Slice 24 — account preferences and transcripts
- [x] Slice 25 — contextual lines, still without invented scores
- [x] Slice 26 — safety, keyboard, motion, and the principal brief

Verification for slice 20, run on 2026-12-06:

| Command or check | Result |
| --- | --- |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` in `src/web` | Exit 0. 6 files, 39 tests. After the bob inset, `placePip.test.ts` passed 7 |
| `cmp` of `public/brand/pipquiz-pq.png` and `assets/pipquiz-pq.png` | Same bytes |
| Browser, home, register, verify, and `/play/focus` | No "Talk to Pip". `/play/focus` is the 404 page |
| Browser, `/account` with no child selected | No Pip |
| Browser, Play as Alex | Pip at 156px, alt `Pip`, button name "Talk to Pip". Scroll width did not exceed the viewport at 390, 1280, or 1553. After the icon change, the same check showed `src` `/brand/pip-mascot.svg`. The favicon link stayed `/brand/pipquiz-pq.png` |
| Click Talk to Pip | Pose was `wave`, then `idle` |
| Not now, then home and back to account without a reload | Pip stayed gone. A reload brought Pip back |
| A `data-pip-avoid` box in the corner | Pip moved up and the picture cleared the box |
| `prefers-reduced-motion: reduce` | Computed animation name `none`, transform `none` |

Calm mode was not switched on in the browser. It uses the same still path as reduced motion. The entrance pose finished before it was sampled. The throwaway account was deleted. Aspire was stopped.

## Phase 0 — Plan

**Done.** 2026-11-11.

- [x] Read `pipquiz.com/ai/briefs/initial.md`
- [x] Fetched https://nimorakid.com/en-us
- [x] Inspected Kidza `style.css`, `_options.scss` colors, and `screenshot.png`
- [x] Noted stack versions from the reference apps. Those repos are not part of PipQuiz.
- [x] Wrote this spec and the slice prompts under `pipquiz.com/ai/specs/`
- [x] Merged `ai/PipQuiz_MVP_Plan/` into this plan on 2026-11-15 (folder later removed). Recorded in [decisions.md](decisions.md).
- [x] Path cleanup on 2026-11-26: `ai/briefs/initial.md`, `ai/PLAN.md`, `assets/kakooma/`, `assets/uzzle/`. No `ai/prompts/`.

Verification: documents only. No app commands.

## Phase 1 — Scaffold

Slice [01](prompts/01-scaffold.md). One agent.

**Done.** 2026-11-26. Waiting for the user’s review before slice 02.

- [x] `pipquiz.com/src` builds
- [x] Aspire starts Postgres, migrations, API, and web
- [x] `/health` returns success
- [x] `/` renders `pipquiz-main.png`

Built:

- `src/apphost.cs`, `global.json`, `aspire.config.json`, `.gitignore`, `README.md`.
- `api/PipQuiz.sln` with `PipQuiz.Api`, `PipQuiz.Migrations`, `PipQuiz.MigrationService`, `PipQuiz.ServiceDefaults`, and `PipQuiz.Api.Tests`.
- API: service defaults, problem details, Npgsql data source `pipquiz`, Dapper underscore mapping, `GET /health`, OpenAPI in Development only. Port 5088.
- Migrations: FluentMigrator, one empty baseline `202611260000`. The service migrates, then exits 0, or exits 1 when the migration fails.
- Web: Next.js 16.3.5 with pnpm, `output: "standalone"`, `reactStrictMode`, a home page that shows the logo, and the `/api/*` proxy with its tests.

The scaffold agent (GPT 5.6 Sol) wrote the first pass. The lead reviewed it and fixed what the review found. Those fixes are the closed rows in [bugs.md](bugs.md) and the choices in [decisions.md](decisions.md).

Verification, run by the lead on 2026-11-26 after the last edit:

| Command | Result |
| --- | --- |
| `cd src/api && dotnet build` | 0 warnings, 0 errors |
| `cd src/api && dotnet test --no-build` | Passed 1, failed 0 (`/health` returns 200 without a database) |
| `cd src/web && pnpm install --frozen-lockfile` | Exit 0. Lockfile passes pnpm’s release-age check with no exemption |
| `pnpm typecheck` | Exit 0 |
| `pnpm lint` | Exit 0 |
| `pnpm test` | 1 file, 6 tests passed (the proxy) |
| `pnpm build` | Compiled. Routes `/`, `/_not-found`, `/api/[...path]`. `.next/standalone/server.js` exists |
| `cd src && aspire run` | `api` Running and Healthy on `http://localhost:5088`. `migrations` Finished. `postgres`, `pipquiz`, `pgweb`, and `web` Running and Healthy. Aspire gave the web port 51528 on that run |
| `curl http://localhost:5088/health` | 200, body `Healthy` |
| `curl http://localhost:51528/` | 200. The image is `/brand/pipquiz-main.png`, alt `PipQuiz`, 560 by 186 |
| `curl http://localhost:51528/brand/pipquiz-main.png` | 200 `image/png`. SHA-256 equals `assets/pipquiz-main.png` |
| `curl http://localhost:51528/api/auth/me` | 404 with `server: Kestrel`, the same answer as the API directly. The proxy reaches the API. No auth route exists until slice 03 |
| `psql` in the Postgres container | Server 17.12. `VersionInfo` holds `202611260000 Baseline. No tables.` It is the only table |
| Migration service against an unreachable database | Logs `Database migrations failed.` and exits 1 |
| Browser | Home loaded in the Cursor browser. The logo shows at the right proportions |

After the checks: `aspire stop --apphost apphost.cs`. Port 5088 is free, no containers are running, and the `pipquiz-postgres` volume is kept. Nothing was committed.

Aspire 17, 2026-11-28 (lead, after the user asked for the app host and the documents to be on 17). The Aspire packages moved from 13.6.4 to 17.0.0, and `apphost.cs` moved to the way 17 writes a host: no `Aspire.AppHost.Sdk` line, `AddDotnetProject` by path, no `#:project` lines. Details in [decisions.md](decisions.md). The rows in the later phases that say “13.6.4 app host” record what ran on that day and are left as they are.

| Command or check | Result |
| --- | --- |
| `aspire update --apphost apphost.cs --channel stable --yes` | Updated `Aspire.AppHost.Sdk`, `Aspire.Hosting.PostgreSQL`, `Aspire.Hosting.JavaScript`, and `Aspire.Npgsql` from 13.6.4 to 17.0.0, and wrote `sdk.version` 17.0.0 to `aspire.config.json` |
| NuGet’s record for the six Aspire packages at 17.0.0 | No advisory. Not deprecated. They target .NET 10 |
| `dotnet build apphost.cs`, straight after the update | No NU1903. Three new warnings: ASPIRE012 for the obsolete SDK, and CS0618 twice for `AddProject` |
| `dotnet build apphost.cs`, after the host was rewritten | Exit 0. No warning |
| `cd src/api && dotnet build` | 0 warnings, 0 errors |
| `cd src/api && dotnet test --no-build` | Passed 64, failed 0 |
| `dotnet list package --vulnerable --include-transitive` on the API project | No vulnerable packages |
| `cd src && aspire run`, Aspire CLI 17.0.0 | `api` Running and Healthy on `http://localhost:5088`. `migrations` Finished with exit code 0. `postgres`, `pipquiz`, `mailpit`, and `web` Running and Healthy. Web on 52282 on that run |
| `curl` through the web origin | Home 200. Register 201. Mailpit holds one message, and its link starts with the web address. Verify 204, then `emailVerified` is true. `/account` 200. Delete 204 |
| `psql` in the Postgres container | `VersionInfo` holds the three versions. `households` has 0 rows after the delete |

Not run on 17: the browser. The web app did not change, and `curl` went through the same Next proxy. `aspire publish` and `aspire deploy` have never been run for this project, on either version.

After the checks: `aspire stop --apphost apphost.cs`. Port 5088 is free. Nothing was committed.

## Phase 2 — Design shell

Slice [02](prompts/02-design-shell.md). Parallel with phase 3.

**Done.** 2026-11-26. Waiting for the user’s review before slice 03. It ran after slice 01, not beside slice 03.

- [x] Home matches the layout in plan.md section 6 at 390px and 1280px
- [x] `pipquiz-main.png` and `pipquiz-pq.png` are in `web/public/brand`
- [x] No Kidza logo and no demo photograph in `web/`. This line used to read “No Kidza images”. The 2026-11-15 decision copies the template’s ornaments and icon fonts in, and they are in `web/public/brand/theme/`.

Built:

- `src/theme.ts`: the MUI theme with `cssVariables: true`, the plan’s tokens, the entrance keyframes, the focus ring, and the reduced-motion switch.
- `src/fonts/index.ts` and the font files: Recoleta and GT Walsheim through `next/font/local`, and the two icon fonts.
- `src/components/`: `Logo`, `Shell`, `Scallop`, `CloudWave`, and four small files the shell needed: `SiteThemeProvider`, `SiteNav`, `Icon`, `PillButton`.
- `src/app/(marketing)/`: the layout, the home page, and `_components/` for the hero, the three facts, the ten activity cards, and the four steps.
- `src/app/layout.tsx`: fonts, theme provider, metadata, and the favicon. `src/app/page.tsx` is deleted.
- `public/brand/theme/icons/` and `public/brand/theme/ornament/`: two icon fonts and six ornaments, each the same bytes as the template file except the star, whose fill is corrected. `public/brand/pipquiz-pq.png` is the favicon.
- Two packages: `@mui/material-nextjs` 9.4.0 and `@emotion/cache` 11.14.0.

`Shell` takes `signedIn` and `headerSlot`. Later slices use those and do not edit `Shell.tsx`. The entry is in [decisions.md](decisions.md).

The design agent (Claude Opus 5.5) wrote the slice. The lead reviewed it and fixed one defect: the page was 35px too wide on a phone. It is the closed row in [bugs.md](bugs.md).

Fidelity pass, 2026-11-27 (lead, after the user asked to match Kidza as closely as the bans allow): denser top scallop, purple secondary CTA with pulse ring, white multi-lobe `CloudWave` into a full-bleed white Facts band, hero ornaments. Headings were switched from Recoleta to Quicksand the same day, matching the live demo. Activity cards were restyled the same day to the white post-card layout, without the purple hover fill. Details in [decisions.md](decisions.md). Re-checked `pnpm typecheck`, `lint`, `test`, ban scan, and 1280 side-by-side vs `https://kidza.casethemes.net/`.

Verification, run by the lead on 2026-11-26 after the last edit:

| Command or check | Result |
| --- | --- |
| `cd src/web && pnpm install --frozen-lockfile` | Exit 0 |
| `pnpm typecheck` | Exit 0 |
| `pnpm lint` | Exit 0 |
| `pnpm test` | 1 file, 6 tests passed |
| `pnpm build` | Compiled. `/` is prerendered static |
| `cd src/api && dotnet test` | Passed 1, failed 0 |
| `rg -i "kidza\|case-?themes\|nimora" src public` in `src/web` | No match in text files, file names, or raw bytes |
| `curl` of `/` from `next start -p 3187` | 200. No banned word. One `h1`. One each of `header`, `nav`, `main`, `footer`. Both `<img>` tags have `src="/brand/pipquiz-main.png"` and alt `PipQuiz`, at 160 by 53 and 280 by 93. The footer sentence matches the slice word for word. The favicon link is `/brand/pipquiz-pq.png` |
| Copied assets against `assets/kidza` with `cmp` | 12 template files and both logo files are byte-identical to their sources |
| The four copied PNG ornaments, looked at | A white panel, an orange blob, a drawn border, a yellow badge. No person |
| Browser at 1280 | No horizontal scroll. Seven font faces loaded. The headline is Recoleta and the text is GT Walsheim. Icons draw as glyphs. The page is `#F6F3E6`. The main column is 1120px. The logo shows no box in the header or on the hero panel |
| Browser at 390, phone emulation | Scroll width 390 against a 390 viewport at load, at 0.6s, and at 2.5s. Ten cards in one column. The Menu button is shown, and a click opens Activities, How it works, and Start playing with `aria-expanded` true |
| Width sweep at 320, 390, 600, 768, 900, 1024, 1199, 1200, 1280, 1600 | No horizontal scroll at any width, at load or settled. Card columns go 1, 2, 3, 4 |
| `prefers-reduced-motion: reduce` | 26 animated elements, all at opacity 1, none animating, none displaced. Transitions are 0s |

Not re-run by the lead: the signed-in `Shell` props. The design agent rendered them once and reverted. Slice 03 is the first real use. A real Tab-key pass is slice 18.

After the checks: the server on 3187 is stopped, the browser tabs are closed, and nothing was committed.

## Phase 3 — Parent auth

Slice [03](prompts/03-parent-auth.md). Parallel with phase 2.

**Done.** 2026-11-28. Waiting for the user’s review before slice 04. It ran after slice 02, not beside it.

- [x] Register, login, logout, password change, delete
- [x] Refresh keeps the session through the Next proxy
- [x] Household A cannot use household B’s cookie

Built:

- `PipQuiz.Api/Auth/`: six files. `AuthEndpoints.cs` holds the service setup, the middleware order, and the six routes: `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me`, `DELETE /api/account`, `POST /api/account/password`. `SessionCookie.cs` holds the cookie names, the stamp, and `HouseholdId()`, which later slices call to scope a query. `HouseholdStore.cs` is the Dapper access. `AuthValidation.cs` holds the email, password, and display-name rules.
- `PipQuiz.Migrations/202611280000_Households.cs`: the `households` table from plan section 4, unique email, `plan` check.
- `Program.cs`: three lines, `AddPipQuizAuth()`, `UsePipQuizAuth()`, `MapAuthEndpoints()`.
- The session is ASP.NET Core cookie authentication. `pq_session` is HttpOnly, SameSite=Lax, Path=/, 14 days sliding, Secure in Production. It carries the household id and a stamp taken from the password hash. Every authenticated request reads the row. A deleted account or a changed password ends every other session.
- Rate limit: 10 a minute per caller IP, one bucket shared by register, login, password change, and delete. Logout is not limited. The caller IP is the rightmost `X-Forwarded-For` entry, and only when the TCP peer is loopback.
- `web/src/features/auth/`: `api.ts`, `session.ts`, `LoginForm`, `RegisterForm`, `AccountSecurity`, `AuthFormShell`, `FormAlert`, `leaveTo.ts`, `problemDetails.ts`, `validation.ts`, and two test files.
- `web/src/app/(auth)/`: layout, `/login`, `/register`. A signed-in parent is sent to `/account`.
- `web/src/app/(app)/`: the layout that requires a session and uses `Shell signedIn`, and `/account`, which renders `AccountSecurity`.
- `web/src/components/QueryProvider.tsx`: the TanStack Query provider. Slice 05 reuses it.
- No npm package was added. Three packages were added to the test project. `route.ts`, `Shell.tsx`, and the root layout are unchanged.

The auth agent (Claude Opus 4.7) wrote the first pass and reported every check green. The lead read the whole diff and found defects that the green checks did not show. They are the closed rows in [bugs.md](bugs.md), and the choices are in [decisions.md](decisions.md). One defect stays open: the rate limit can be skipped when nothing sits in front of the Next server.

Verification, run by the lead on 2026-11-28 after the last edit:

| Command or check | Result |
| --- | --- |
| `cd src/api && dotnet build` | 0 warnings, 0 errors |
| `cd src/api && dotnet test --no-build` | Passed 37, failed 0. 36 auth tests on a Postgres 17 container that the real migration runner set up, and the health test |
| The cookie check turned off, then `dotnet test` | 2 tests fail: the deleted account’s copied cookie, and the session from before a password change. Restored after |
| `X-Forwarded-For` trusted from any peer, then `dotnet test` | 1 test fails: the rotating header from a non-loopback peer. Restored after. The file matched its copy byte for byte |
| `cd src/web && pnpm install --frozen-lockfile` | Already up to date |
| `pnpm typecheck` | Exit 0 |
| `pnpm lint` | Exit 0, no warning |
| `pnpm test` | 3 files, 20 tests passed |
| `pnpm build` | Compiled. `/login`, `/register`, and `/account` are rendered on demand. `.next/standalone/server.js` exists |
| `rg -i "kidza\|case-?themes\|nimora" src public` in `src/web` | No match |
| `rg "localStorage\|sessionStorage\|document\.cookie" src` in `src/web` | No match |
| `cd src && aspire run`, Aspire CLI 17.0.0 with the 13.6.4 app host | `api` healthy on `http://localhost:5088`. Aspire gave the web port 49236 on that run |
| `psql` in the Postgres container | `VersionInfo` holds `202611260000` and `202611280000`. `households` has the eight columns, `IX_households_email` unique, and `households_plan_check` |
| `curl` of the web origin, signed out | `/account` is 307 to `/login`. `/api/auth/me` is 401 `application/problem+json`. A plain form POST to `/login`, as a browser sends before the page is interactive, is 200 with the login page, and the password is not in the page |
| Browser, register | The Cursor browser on the dev servers Aspire started. The unchecked box shows the error as text. With it checked, the page goes to `/account` and reads “Hi, Pat O'Brien” for a name typed with a curly apostrophe |
| Browser, the refresh check | After `location.reload()`, navigation type `reload`: still `/account`, and `fetch('/api/auth/me')` is 200. `document.cookie` is empty. `localStorage` and `sessionStorage` are empty. Both `/api` calls went to `http://localhost:49236` |
| Browser, password change | A wrong current password is 401 with “The current password did not match.” and the parent stays signed in. The right one is 204 with “Password updated.” A second session, opened with `curl` through the web origin before the change, is then 401 and its cookie is cleared. The old password is 401 at login and the new one is 204 |
| Browser, log out and log in | Log out goes to `/login` with the signed-out header. The old password shows “The email or password did not match.” The new password, with the email in capitals and padded with spaces, goes to `/account` |
| Browser, delete | A wrong password shows “The password did not match.” The right one goes to `/`, `/api/auth/me` is 401, and `households` has 0 rows |
| `curl` of the web origin, register | A second register with the email in capitals is 409. Without `parentConfirmed` it is 400. The cookie arrives as `pq_session=…; expires=…; path=/; samesite=lax; httponly`. The stored email is lowercase and the password column is an 84-character hash |
| Rate limit through the web origin | Twelve wrong logins: ten 401, then 429 twice, `Retry-After: 60`. Logout is still 204 |
| The same twelve, each with an invented `X-Forwarded-For` | Twelve 401. The limit is skipped. This is the open row in [bugs.md](bugs.md) |
| Browser at 390, phone emulation | `/register` and `/account`: scroll width 390 against a 390 viewport |
| `aspire logs api`, searched | No password, no hash value, no cookie value, and no email. SQL text has `$1` placeholders |

Not verified: a real Tab-key and Enter-key pass on the forms (the automation’s Enter did not submit; a click did). That is slice 18. The sliding renewal is proven in a test with a clock moved by hand, not by waiting in a browser. `Secure` on the cookie is proven in a test host set to Production, not in a deployed site. “Go to hub” in the signed-in header is a 404 until slice 06.

After the checks: `aspire stop --apphost apphost.cs`. Port 5088 is free, no containers are running, the `pipquiz-postgres` volume is kept, and the three test accounts are deleted. `next-env.d.ts` was restored after the build rewrote it. Nothing was committed.

## Phase 3b — Email verification

Slice [03b](prompts/03b-email-verification.md). Added on 2026-11-28 at the user’s request. The entry is in [decisions.md](decisions.md).

**Done.** 2026-11-28. Waiting for the user’s review before slice 04. Slice 03 is not committed yet, so both slices are in the working tree together.

- [x] Register mails one link, and the link confirms the address once
- [x] A link older than 24 hours is refused
- [x] `me` reports `emailVerified`, and the account page shows the notice and a resend button until it is true
- [x] A route can refuse an unconfirmed parent with 403
- [x] A message reaches Mailpit under `aspire run`

Built:

- `PipQuiz.Api/Email/`: `IEmailSender`, `SmtpEmailSender` on MailKit, `LogEmailSender` for the API run alone in Development, the settings and their startup check, the token, and the message.
- `PipQuiz.Api/Auth/`: `EmailVerificationStore`, the routes `POST /api/auth/verify` and `POST /api/auth/verify/resend`, `emailVerified` on `me`, and `RequireVerifiedEmail()`. The cookie check keeps the household row on the request, so neither `me` nor the 403 check reads it again.
- `PipQuiz.Migrations/202611280100_EmailVerification.cs`: `households.email_verified_at` and the `email_verifications` table.
- `apphost.cs`: a `mailpit` container, and the API’s SMTP host, port, from address, and public URL. The public URL is the web resource’s endpoint.
- `web/src/features/auth/`: `VerifyEmailNotice` on the account page, `VerifyEmailCard`, and `pickVerifyToken` with its test. `web/src/app/verify/`: the layout and the page.
- One package: MailKit 4.18.2 in the API project. No npm package. No new line in `Program.cs`.

No route uses `RequireVerifiedEmail()` yet. Slice 04 puts it on `POST /api/children`, and its prompt says so.

The auth agent (Claude Opus 4.7) wrote the first pass and reported every check green. The lead read the whole diff. What the review changed is the closed row in [bugs.md](bugs.md). The choices are in [decisions.md](decisions.md).

Verification, run by the lead on 2026-11-28 after the last edit:

| Command or check | Result |
| --- | --- |
| `cd src/api && dotnet build` | 0 warnings, 0 errors |
| `cd src/api && dotnet test --no-build` | Passed 64, failed 0. The 37 from slice 03 and 27 new |
| Six breaks made on purpose, each followed by `dotnet test` | Each failed at least one test: the expiry not checked; the token read and not deleted; the household’s other links kept; no one-a-minute wait; no five-link cap; the 403 check letting everyone through. Restored after. The two files matched their copies byte for byte |
| `cd src/web && pnpm typecheck` | Exit 0 |
| `pnpm lint` | Exit 0, no warning |
| `pnpm test` | 4 files, 24 tests passed |
| `pnpm build` | Compiled. `/verify` is rendered on demand |
| `rg -i "kidza\|case-?themes\|nimora" src public` in `src/web` | No match |
| `cd src && aspire run`, Aspire CLI 17.0.0 | `api`, `web`, `postgres`, and `mailpit` Running and Healthy. `migrations` Finished. Web on 51115 and the Mailpit page on 51112 on that run |
| `psql` in the Postgres container | `VersionInfo` holds `202611280100`. `email_verifications` has the five columns |
| `curl` register through the web origin, with `Host`, `Origin`, and `X-Forwarded-Host` set to `attacker.example` | 201. Mailpit holds one message, from `hello@pipquiz.test` to the registered address, subject “Confirm your email for PipQuiz”. The link starts `http://localhost:51115/verify?token=` and the token is 43 characters. The HTML part has one link and no image |
| `curl`, opening the link | 200 and a page with `referrer` `no-referrer` and `robots` `noindex`. `emailVerified` is still false |
| `curl`, resend inside the minute | 429, `Retry-After: 44`, “Wait 44 seconds before asking for another email.” Mailpit still holds one message. With no session: 401 |
| `curl`, verify with no cookie | A wrong token is 400 with the sentence. The real one is 204 and sets no cookie. `me` then has `emailVerified` true. The same token again is 400. Resend is then 204 and Mailpit still holds one message |
| Browser, the account page | The Cursor browser on the dev servers Aspire started. A new parent sees the notice with the address and “Send it again”. Pressed inside the minute, it shows the refusal as text |
| Browser, the link | The link read from Mailpit opens the page with the button. Pressing it gives 204 and “Your email is confirmed.” The address bar reads `/verify`. After a reload of `/account` the notice is gone |
| Browser, the same link again | 400. The page shows the API’s sentence, no button, and a link to the account. `/verify` with no token says the link is incomplete and has no button |
| The Mailpit container stopped | Register is 201 after 10.06 seconds and the parent is signed in, unverified. Resend is 503 after 10.02 seconds with “We could not send the email.” No link row is left. With the container started again, resend is 204 and the message arrives |
| `aspire logs api`, searched | No token, no link, no password, no hash value, no cookie value, and no email address. The two mail failures are logged with the household id and the timeout |

Not verified: no mail has been sent through a real provider, so TLS, a login, and delivery to a real inbox are untested. `/verify` was not looked at on a phone width; it uses the same card as the login page, which was. One sentence on the dead-link page was reworded after the last browser look. Nothing calls `RequireVerifiedEmail()` on a real route until slice 04, so the 403 is proven on the check itself.

After the checks: `aspire stop --apphost apphost.cs`. Port 5088 is free, no containers are running, and the three test accounts are deleted. `next-env.d.ts` was restored after the build. Nothing was committed.

## Phase 3c — Railway Docker scaffolding

Not a product slice. Added 2026-11-28 when Railway Railpack failed on the repo root.

- [x] `src/api/Dockerfile` and `src/api/Dockerfile.migrations`
- [x] `src/web/Dockerfile` (Next standalone + pnpm)
- [x] `railway.api.toml` / `railway.migrations.toml` (API) and `railway.toml` (web) with Dockerfile builder and watch paths. The API file was `railway.toml` until 2026-12-03, when the migrations service turned out to load it and build the API
- [x] `docker-compose.yml` for a local production-image smoke test
- [x] Runbook at `deploy/railway.md`
- [x] Images verified locally: `docker compose build` for api, migrations, and web; `docker compose up` then `curl /health` → `Healthy`, web `/` → 200, migrations log `Database migrations completed successfully.` Stack torn down with `docker compose down`
- [x] 2026-11-29: live mismatch diagnosed — GitHub Dockerfiles need Root `/src/api` (migrations/api) and `/src/web`; staged Root `/` was wrong. Local uncommitted repo-root rewrite reverted. Dashboard must apply the Railway agent’s `/src/api` + `Dockerfile.migrations` (and the api/web equivalents)
- [ ] Live Railway services created and first deploy succeeded. Railway’s commits of 2026-12-03 say the API was running there and sending mail. The lead has not checked the live site, so this stays open until someone records a check
- [x] 2026-12-03, Railway’s agent: the pnpm cache mount id has the `s/<serviceId>-` prefix; the API config file is `railway.api.toml`; the runbook builds the connection string from `PG*`; the API sends through Mailgun’s HTTP API when `Email:Mailgun:ApiKey` is set

Verification of the 2026-12-03 pull, run by the lead on 2026-12-03:

| Command or check | Result |
| --- | --- |
| `cd src/api && dotnet build` | 0 warnings, 0 errors |
| `cd src/api && dotnet test --no-build` | Passed 76, failed 0. 64 from slices 03 and 03b, the contact tests, and 5 Mailgun sender tests |
| `cd src/web && pnpm install --frozen-lockfile`, `typecheck`, `lint`, `test`, `build` | All exit 0. Lint has no warning. 24 tests |

Not verified: a real Mailgun send, and anything on the live site. The two Railway defects in [bugs.md](bugs.md) come from reading the setup, not from the live site.

Aspire remains the local host. Railway runs the Docker images, not `apphost.cs`.

## Contact form — 2026-12-03

Not a numbered slice. Added because the user asked to send a site message to `support@mg.pipquiz.com` so the Mailgun route can forward it.

- [x] `POST /api/contact` sends one message to `support@mg.pipquiz.com`, Reply-To the address on the form
- [x] 2026-12-06: a checkbox, off by default, blind-copies that same message to the address on the form
- [x] A bad address or an empty message is 400 and sends nothing
- [x] A send failure is 503
- [x] `/contact` is linked from the footer

Built: `PipQuiz.Api/Contact/ContactEndpoints.cs`, optional `ReplyTo` on `EmailMessage`, `web` page `(marketing)/contact`, footer link. The privacy line in the footer is unchanged.

Verification:

| Command or check | Result |
| --- | --- |
| `dotnet test --filter FullyQualifiedName~ContactTests` | Passed 7, failed 0 |
| `pnpm typecheck` and `pnpm lint` in `src/web` | Exit 0 |
| Local API + `pnpm dev`, then the contact page in the browser | Footer link opens `/contact`. A filled form shows “Message sent”. The Development log records `To: support@mg.pipquiz.com` and Reply-To `mattmozer@gmail.com`. A bad address through the proxy is 400 |

Live `pipquiz.com` does not have this until the user deploys. Local Mailpit or the Development log sender does not forward to Gmail.

Copy checkbox, checked on 2026-12-06:

| Command or check | Result |
| --- | --- |
| `dotnet test --filter FullyQualifiedName~ContactTests` | Passed 9, failed 0 |
| `pnpm typecheck` and `pnpm lint` in `src/web` | Exit 0 |
| Browser on the Aspire web origin, `/contact` | The checkbox is unchecked. Checking it and sending shows “A copy of that message is on its way to copy.check@example.com.” Mailpit has one message, To `support@mg.pipquiz.com`, Bcc that address, Reply-To the same, body the note that was typed |

The stack was stopped after that check.

2026-12-06: the checkbox and its label share one center line, and the row lines up with the fields and the Send button. Checked in the browser at `http://localhost:3000/contact`: the box and the words both sit at the same vertical midpoint.

## Password recovery — 2026-12-06

Not a numbered slice. A parent who forgot the password can ask for a link and set a new one.

- [x] `/login` links to `/recover`
- [x] A known address is mailed a one-hour link. An unknown address gets the same “check your email” answer and no mail
- [x] The link opens a form. Saving the password signs that browser in
- [x] A fourth different address in a minute pauses recovery for that caller for 5 minutes
- [x] Repeating one address does not pause it, and does not send a second mail inside 60 seconds

Verification, run by the lead on 2026-12-06:

| Command or check | Result |
| --- | --- |
| `dotnet test --filter FullyQualifiedName~PasswordRecoveryTests` | Passed 7, failed 0 |
| `pnpm typecheck` and `pnpm lint` in `src/web` | Exit 0 |
| Browser on the Aspire web origin | Log in shows “Forgot your password?”. `/recover` for a throwaway account shows “Check your email”. Mailpit held a link to `/reset-password`. Saving a new password opened `/account` as that parent, and the address was confirmed. The throwaway account was then deleted |

2026-12-06: the form asks for the password twice. A mismatch shows “Those passwords do not match.” and does not post. Matching values still post `{ token, newPassword }`.

| Command or check | Result |
| --- | --- |
| `pnpm typecheck` in `src/web` | Exit 0 |
| Browser at `http://localhost:3000/reset-password?token=browser-check` | Two different passwords showed the mismatch message and the dev log had no POST. The same password in both fields posted `POST /api/auth/recover/reset`. That request was 503 because the API was not running for this check |

On Railway, deploy `migrations` before the API. The `password_resets` table has to exist first.

## Home header follows the session — 2026-12-06

The home page and `/contact` share the marketing layout. It now reads the session. A parent who is signed in sees “Account”. With no session they see “Log in”.

| Command or check | Result |
| --- | --- |
| `pnpm typecheck` in `src/web` | Exit 0 |
| Browser on the Aspire web origin | Signed out, `/` showed “Log in”. After registering, `/` and `/contact` showed “Account”. Deleting that account returned to `/` and the bar said “Log in” again |

## Password change asks for a login first — 2026-12-06

On `/account`, the password card shows only a password field and “Log in”. A wrong password stays on that step and says “The email or password did not match.” The right password replaces that form with the new-password field. Saving it says “Password updated.” and the login step comes back.

| Command or check | Result |
| --- | --- |
| `pnpm typecheck` and `pnpm lint` in `src/web` | Exit 0 |
| Browser at `http://localhost:49881/account` | Registered a throwaway account. The card had no new-password field. A wrong password showed the login error. The account password revealed “Choose a new password.” Saving `new-password-10` showed “Password updated.” and the login step. Logging out, the old password was 401 and the new one opened `/account`. The throwaway account was then deleted |

After the check: `aspire stop --apphost apphost.cs`.

## Phase 4 — Child profiles

Slice [04](prompts/04-child-profiles.md).

**Done.** 2026-12-03. Waiting for the user’s review before slice 05.

- [x] Parent can add, edit, select, and delete a child
- [x] A parent whose email is not confirmed cannot add a child
- [x] Age band is `sprout` or `scout` only
- [x] Sound defaults off
- [x] Selecting a child sets `pq_child`. `/api/hub` is not part of this slice.

Built:

- `PipQuiz.Migrations/202611280200_Children.cs`: the `children` table from plan section 4, the age-band check, `ON DELETE CASCADE` to `households`, an index on `household_id`.
- `PipQuiz.Api/Children/`: `ChildrenEndpoints.cs` (the five routes), `ChildStore.cs` (Dapper; every statement carries `household_id`), `ChildValidation.cs`, `Child.cs`, and `ActiveChild.cs`. `HttpContext.ActiveChildAsync()` is the one reader of `pq_child`. Slice 05 uses it.
- `Program.cs`: `app.MapChildrenEndpoints();` and its `using`.
- `web/src/features/children/`: the client calls, a server-side `getChildren()`, `ActiveChild` (“Playing as {name}” in the header), `ChildrenSection`, `ChildCard`, `AddChildForm`, `EditChildForm`, `AgeBandPicker`, and the name check with its test.
- `(app)/layout.tsx` passes `ActiveChild` to `Shell` through `headerSlot`. The account page passes `ChildrenSection` into `AccountSecurity`, which gained one optional `children` prop.
- No package was added.

The auth agent (Claude Opus 4.7) wrote the first pass and reported every check green. The lead read the diff. What the review changed is the closed row in [bugs.md](bugs.md). The choices are in [decisions.md](decisions.md).

Verification, run by the lead on 2026-12-03 after the last edit:

| Command or check | Result |
| --- | --- |
| `cd src/api && dotnet build` | 0 warnings, 0 errors |
| `cd src/api && dotnet test --no-build` | Passed 95, failed 0. The 76 from before and 19 child tests |
| Six breaks made on purpose, each followed by `dotnet test` | Each failed at least one test: the update not scoped to the household; the delete not scoped; no household row lock before the count (8 created instead of 1); the active-child read trusting any child id; no email check on add; delete not clearing `pq_child`. Restored after, byte for byte |
| The concurrent-add test, three runs on the real code | Passed each time |
| `cd src/web && pnpm typecheck`, `lint`, `test`, `build` | All exit 0. No lint warning. 5 files, 32 tests |
| `rg` for Kidza, Case-Themes, Nimora, and for `localStorage`, `sessionStorage`, `zustand` in `src/web` | No match |
| `cd src && aspire run` | All resources healthy. `VersionInfo` holds `202611280200`. `children` has the nine columns and defaults |
| Browser, unconfirmed parent | The Cursor browser on the dev servers Aspire started. The account page shows the confirm notice, a Children card, and no add form |
| Browser, after the link from Mailpit | The notice is gone and the add form shows. Alex (Sprout) added through the form. Sam (Scout) added through the API. Both start with calm mode and sound off |
| Browser, Play as | “Play as Alex” puts “Playing as Alex” in the header and the card, in the same page, with no reload. “Play as Sam” moves it. `document.cookie` is empty |
| Browser, delete the active child | The confirm reads “Delete Sam's profile? Their stars and progress are removed too.” After it, the header and the card show no one playing, without a reload. The list has Alex only |
| Browser at 390, phone emulation | Scroll width 390 against a 390 viewport. “Playing as Alex” wraps below the logo |
| Account delete | 204. `households` and `children` both have 0 rows |

Not verified: Edit was not pressed in the browser; the API tests cover the update. The two copy fixes in `ChildrenSection` were checked with `typecheck`, `lint`, and `build`, not looked at again in the browser. A real keyboard pass is slice 18.

After the checks: `aspire stop --apphost apphost.cs`. No containers are running. The test account is deleted. `next-env.d.ts` was restored after the build. Nothing was committed.

## Phase 5 — Play contract

Slice [05](prompts/05-play-contract.md).

- [x] Sample activity supports start, attempt, hint, and complete
- [x] A refresh mid-level returns the same item
- [x] Stars are 3, 2, or 1, and a replay keeps the best
- [x] Answer keys are absent from the web bundle and from GET responses
- [x] A second household receives 403

**Built 2026-12-12. Ready for review.** Run the local app, select a Sprout child on `/account`, and open `/play/sample`.

Migration `202612120000` adds sessions, attempts, and progress. Each session keeps its original age band so editing the child cannot change an unfinished level. Each attempt or hint stores its response and result together. The session start response supplies the next sequence number in the `X-Play-Next-Seq` header so the browser can resume after refresh. The last correct response writes progress and runs the reward hooks in one transaction.

| Check | Result |
| --- | --- |
| `dotnet test --no-restore -m:1` with PostgreSQL 17 | 128 passed. Includes concurrent starts and duplicate finishes, changed responses on a reused sequence, hint scoring, replay best stars, expiry, item timing, and cross-household access. |
| `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | Typecheck and lint passed, all 39 web tests passed, and the production build includes `/play/sample`. Loading the route in Next dev refreshed its cached route types for the standalone typecheck. |
| Sample content check | Checked 99 web source and production JavaScript files for the sample item IDs and serialized answer keys. Zero matches. |
| Production build in Chrome at 390px | Signed-out play redirected to login. With a Sprout selected, a hint and Break worked. The browser requested speech for the visible prompt only after Speak was pressed. Refresh returned to item two. The hinted run earned two stars and a clean replay earned three. The page fit the viewport. |

## Phase 6 — Hub and daily plan

Slice [06](prompts/06-hub-daily.md). Built 2026-12-12 and ready for review.

- [x] The signed-in header opens `/hub`. A parent can choose or switch the player on `/account`.
- [x] The API saves up to two distinct published activities for the active child's age band and UTC date. Reloads keep the saved selection.
- [x] Each card links to play. The grid shows the child's best stars and levels cleared. The last planned clear marks the day complete in the same transaction as progress.

At slice 06, the local catalog had one Sprout activity, Count with Pip. Its daily plan had one card and Scout showed an empty state. Migration `202612120100` creates `daily_plans`. If a profile or catalog edit makes a saved activity unavailable, the hub only offers activities the child can still play.

| Check | Result |
| --- | --- |
| `dotnet test --no-restore -m:1`, PostgreSQL 17 | 132 passed. A two-skill test catalog exercised concurrent opens, stable selection, completion on the second clear, and a fresh plan at UTC midnight. |
| `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | All passed. 39 web tests. The production build contains the dynamic `/hub` route. |
| Production build in Chrome | Signed-out hub redirected to login. A parent without a selected child saw Choose a player. The signed-in header opened Alex's hub. At 390px the single daily card persisted on reload and fit the viewport. Completing the sample and returning through the menu showed three stars, one level cleared, and “Today is done.” Switching to a Scout showed the empty state. |

## Phase 7 — Focus Find

Slice [07](prompts/07-focus.md). Built 2026-12-12 and ready for review.

- [x] Select either age band, open Focus Find from the hub, and choose a level. Each band has three levels of three items.
- [x] Find the odd picture in a 2×2 board, search a 3×3 board, then study a board and press Ready to reveal one changed picture. Scout's final boards are 4×4.
- [x] The server scores each tile and unlocks the next level. The hub records best stars and levels cleared.

| Check | Result |
| --- | --- |
| `dotnet test --no-restore -m:1` with PostgreSQL 17 | 134 passed. The two age-band tests played all 18 published boards through the API, checked neighboring misses and correct picks, and verified the single changed picture in each final board. |
| `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | All passed. 39 web tests. The production build contains `/play/focus`. |
| Chrome, Sprout at 390px | Tabbed from the hub link through level selection and used arrows and Enter to finish all three levels. Refresh and Break returned to the same prompt. Speak requested that prompt on press. The hinted run and two clean runs showed eight stars and three cleared levels on the hub. |
| Chrome, Scout at 320px | Completed all three levels, including a touch selection on the last 4×4 board. Every playable board fit the viewport with tiles at least 64px square. The hub showed nine stars. |

## Phases 8–14 and 17 — Activities and mascot

Built and checked locally on 2026-12-12.

- [x] Both bands have three levels of three items per regular activity. Story Dock has one eight-node branching story per band.
- [x] Server tests cover one correct attempt and one miss
- [x] The play page works with touch and keyboard
- [x] Break does not advance the checkpoint
- [x] Speak reads the prompt only after a press

## Phase 15 — Scoreboard

Slice [15](prompts/15-scoreboard.md).

- [x] Board shows only this household
- [x] Hiding family stars leaves only the active child
- [x] Badges for this household show on the board

## Phase 16 — Avatar Studio

Slice [16](prompts/16-avatar.md).

- [x] Studio parts stay locked until 24 best stars and a cleared level in math, memory, and kindness
- [x] An earned cosmetic saves before the studio opens
- [x] A saved avatar reloads

## Phase 18 — A11y and responsive

Slice [18](prompts/18-a11y.md).

- [x] 320, 768, and 1280 checked on home, hub, and one play page
- [x] Keyboard completes a `choose-one` item
- [x] Reduced motion stops the bounce

## Phase 19 — Demo gate

Slice [19](prompts/19-e2e-gate.md).

- [x] The first-demo script in plan.md section 2 runs in Playwright
- [x] Release notes state that public launch still needs a mail provider with DNS records for the verification email, password recovery, a data export, and a legal review

## Combined verification · 2026-12-12

| Slice | Checks and results |
| --- | --- |
| 08 | Memory Garden sequences match the answer keys. Swaps miss, a hint persists, and both bands finished after a retry. Chrome replayed the same sequence after a miss. |
| 09 | Pattern answers, alternate legal routes, wraparound, wall and jump checks ran against the published levels. The third maze’s blocked start was fixed. |
| 10–11 | Tests compute the coin total and check every authored choice. The Sprout phone layout completed Pirate Math. Sam’s Scout Kindness response received the kind coaching line. |
| 12 | Both branches reached the end. Keeping both cookies counted one miss. The second chance led to the same counting node. |
| 13–14 | Dense paths passed and a corner dot missed. Both Hands and Shape Shop checked the visible patterns, including the unique odd shape. Both Stop and Go hold thresholds and wrong taps were tested. At 390px Chrome finished all four routes using pointer, keyboard and timed waits. |
| 15–16 | Two-household Postgres tests covered visibility and badge isolation, repeated grants, 2 and 3 stars for the hat, 23 and 24 stars with all three tracks and 24 without Kindness. Chrome saved the hat, refreshed, switched players and hid family stars. |
| 17 | Captured all four reactions from the actual math card. No development route was added. Reduced motion disabled the animation. |
| 18 | The viewport and keyboard results are below. |
| 19 | `pnpm test:e2e` ran against local Aspire and Mailpit. All 3 scenarios passed in 13.4 seconds. The first used a parent registration, Alex and Sam, three real Focus answers, a reload, Kindness, the private board and the starter and studio save checks. |
| 21–22 | Chrome opened the nonmodal greeting without moving focus, skipped typing, posted a quick reply, minimized with Escape, reopened by keyboard and submitted text with Enter. Three turns used three conversation writes. The engine schedules timeouts and event checks without polling. Fixed-clock tests cover the appearance states and cooldowns. |
| 24–26 | Chrome tested 390px and 1280px, quiet dismissal, manual reopening during the hold, one sticker across navigation, a marked obstacle by the avatar save control, calm mode, reduced motion, disable, transcript expansion, delete one, clear all and reload. The API suite checked scope, redaction, logs, history off, rejected forged text, child deletion and starter variety. The principal brief describes the household-only script. |

### Mascot screenshots

| Idle | Think | Oops | Cheer |
| --- | --- | --- | --- |
| ![Idle](checks/mascot-idle.png) | ![Think](checks/mascot-think.png) | ![Oops](checks/mascot-oops.png) | ![Cheer](checks/mascot-cheer.png) |

### Chrome layout checks

| Width | Result |
| --- | --- |
| 320px | Home, account, hub, Focus and Math fit without sideways scroll. The narrow header used the menu button. Break and Ready returned to the activity. |
| 768px | The same five screens fit. The check found accessible control names and at least 64px square play buttons. Speak requested the prompt only after a press. |
| 1280px | The same screens fit. Tab moved between Math options and Enter submitted the focused answer. No mascot motion under reduced motion. |
| 390px | All ten activities appeared in the browser checks. The verified empty child list, edit form, used verification link, login, change password and disposable account deletion were checked separately. Chrome submitted register, login, edit, change and delete forms with Enter. |

### Commands

- `dotnet build --no-restore -m:1 -v:q` succeeded with 0 warnings and 0 errors. `dotnet test --no-restore -m:1` in `src/api` passed 140, failed 0, skipped 0.
- `dotnet test --no-build --no-restore -m:1 --filter FullyQualifiedName~Tests.Pip.` passed 13, failed 0.
- `pnpm typecheck`, `pnpm lint` and `pnpm build` passed in `src/web`. `pnpm test` passed 45 tests in 9 files.
- The local migrations log reported `202612120200: Unlocks migrated`. The earlier sample route remains available for checkpoints and contract tests, outside the ten daily activity choices.
- A repeat demo directly after manual auth tests hit the shared per-minute quota. The disposable test household was removed. Cleanup now waits out a 429 once. The final full demo passed with normal server limits.

## Pip teaches through motion

Plan only. No production code. The write-up is [Pip teaches through motion/plan.md](Pip%20teaches%20through%20motion/plan.md).

- [ ] Milestone 1 — three local voice takes and a mouth-path still. The repo map and six frames are in the plan.
- [ ] Milestone 2 — dev-only angle lesson on the existing play card. No catalog item and no scoring.
- [ ] Milestone 3 — hold, cancel, and scoring fence on Pirate Math `math-sprout-1-1`.
- [ ] Milestone 4 — 8 + 5 ten-frame lesson on that same item.
- [ ] Milestone 5 — keyboard, reduced motion, device recordings. Flag stays off.
