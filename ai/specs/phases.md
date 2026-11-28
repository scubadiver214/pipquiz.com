# PipQuiz — phases

Phase 0 is the written plan. Later phases are the build. A phase is done only when its checkboxes are true and the verification line names commands that were actually run.

```text
0 Plan
  → 1 Scaffold
      → 2 Design shell
            → 3 Parent auth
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
                        → 15 Scoreboard (after 6, can overlap 7–14)
                              → 16 Avatar Studio
                                    → 18 A11y pass
                                          → 19 E2E and production gate
```

The first run is sequential in this working tree: slice 01, review, slice 02, review, slice 03, review, slice 04, review, slice 05, review. Do not start slice 06 until the user asks. Slice 02 finishes before slice 03 because they share the tree.

After that review, slices 7–14 and 17 can run together after slice 5. Slice 6 starts after slice 5. Slice 15 waits until slice 6’s daily-plan rows exist and creates the empty `unlocks` table. Slice 16 waits until slice 15 and writes the grant rows. Slice 16 must not edit scoreboard files.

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

- [ ] Register, login, logout, password change, delete
- [ ] Refresh keeps the session through the Next proxy
- [ ] Household A cannot use household B’s cookie

## Phase 4 — Child profiles

Slice [04](prompts/04-child-profiles.md).

- [ ] Parent can add, edit, select, and delete a child
- [ ] Age band is `sprout` or `scout` only
- [ ] Sound defaults off
- [ ] Selecting a child sets `pq_child`. `/api/hub` is not part of this slice.

## Phase 5 — Play contract

Slice [05](prompts/05-play-contract.md).

- [ ] Sample activity round-trips: start, attempt, hint, complete
- [ ] A refresh mid-level returns the same item
- [ ] Stars are 3, 2, or 1, and a replay keeps the best
- [ ] Answer keys are absent from the web bundle and from GET responses
- [ ] A second household receives 403

## Phase 6 — Hub and daily plan

Slice [06](prompts/06-hub-daily.md). Parallel with phases 7–14 once phase 5 is merged.

- [ ] Hub lists today’s two skills and the activity grid
- [ ] The same child gets the same plan for the rest of that UTC date
- [ ] Two skills on the plan are different

## Phases 7–14 and 17 — Activities and mascot

Parallel. Prompts 07 through 14 and 17. Each phase is done when:

- [ ] Both age bands, 3 levels, 3 items
- [ ] Server tests cover one correct attempt and one miss
- [ ] The play page works with touch and keyboard
- [ ] Break does not advance the checkpoint
- [ ] Speak reads the prompt only after a press

## Phase 15 — Scoreboard

Slice [15](prompts/15-scoreboard.md).

- [ ] Board shows only this household
- [ ] Hiding family stars leaves only the active child
- [ ] Badges for this household show on the board

## Phase 16 — Avatar Studio

Slice [16](prompts/16-avatar.md).

- [ ] Studio parts stay locked until 24 best stars and a cleared level in math, memory, and kindness
- [ ] An earned cosmetic saves before the studio opens
- [ ] A saved avatar reloads

## Phase 18 — A11y and responsive

Slice [18](prompts/18-a11y.md).

- [ ] 320, 768, and 1280 checked on home, hub, and one play page
- [ ] Keyboard completes a `choose-one` item
- [ ] Reduced motion stops the bounce

## Phase 19 — Demo gate

Slice [19](prompts/19-e2e-gate.md).

- [ ] The first-demo script in plan.md section 2 runs in Playwright
- [ ] Release notes state that public launch still needs email verification, password recovery, a data export, and a legal review
