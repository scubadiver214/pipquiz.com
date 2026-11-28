# PipQuiz — decisions

Newest first. Reverse a choice by adding a new entry. Do not silently switch.

If an older entry disagrees with the entry below, follow the entry below and [plan.md](plan.md).

## 2026-11-27 — Activity cards stay white

The activity cards used the template’s purple fill sweep on hover. The user rejected that rollover and pointed at the theme’s post cards: white surface, a rounded panel on top, a purple pill, a dark title, grey text, an orange dashed rule, and a short footer. The cards now follow that layout. The top panel is a tint and the activity icon. Demo photographs stay out. The footer says “Sign up to try”. Hover lifts the card. It does not change the card to purple. Titles stay Focus, Memory, Logic, Math, Manners, Story, Pencil control, Both hands, Shapes and color, Stop and go.

## 2026-11-27 — Headings use Quicksand

The live theme renders headings in Quicksand, weight 700, tracking -0.04em. The theme stylesheet sets `h1`–`h6` to that family. Recoleta is in the template’s font folder, and the plan had named it for headings, but the demo does not use it on headings. Headings, the fact titles, and the “10 min a day” badge now use Quicksand through `next/font/google` (variable, weights 300–700, Latin). The Recoleta files are removed. Body text stays GT Walsheim. The live demo’s body face is Source Sans 3. That was left, because this change is the heading face.

## 2026-11-27 — Hero cloud stays below the buttons

The white cloud under the hero was covering Start playing and How it works. A first padding increase left about 80px of cream, which was too much. The wave stays, at 72px, with lobes held near the top of the band so the gap is even. Hero padding below the buttons is 88px, about 17px of clearance at 1280, and the wave paints behind the hero content. Rejected: removing the cloud.

## 2026-11-27 — Slice 02 Kidza fidelity pass

The user asked to make the marketing home as close as possible to the live Kidza demo (`https://kidza.casethemes.net/`), without breaking the plan bans (no Kidza logo, demo photos, demo doodles that depict people, or PHP). ThemeForest’s preview URL is Cloudflare-blocked here, so the live demo is the reference.

Matched:

- Denser purple top bar with a deeper scallop (`depth={14}`).
- Hero secondary CTA as a solid purple circle with a pulsing ring, next to label text (template video-button pattern; PipQuiz scrolls to How it works instead of opening a video).
- Multi-lobe white cloud wave under the hero, landing on a full-bleed white Facts band so the divider reads like the template.
- Template ornament PNGs around the logo panel (sun, badge, rings, cookie, dots, blob) plus small CSS stars. No person photographs.
- Orange primary pill keeps the white arrow disc and purple hover from the template button.

Kept different on purpose:

- PipQuiz logo and copy only.
- Two nav links (Activities, How it works) instead of Categories / Shop / search / cart.
- Hero art is the logo on the white panel, not a child photo.
- Recoleta for the h1 (from the template font set); the live demo’s current homepage slide uses a heavy rounded sans for that slide’s title.

Verified at 1280 against the live demo: no horizontal overflow, cloud wave visible, secondary pulse ring present, ban scan clean. `pnpm typecheck`, `lint`, and `test` passed after the edits.

## 2026-11-26 — Slice 02 design shell choices

Made while building and reviewing slice 02. Each one is in the code under `pipquiz.com/src/web`.

`Shell` has two props, and later slices do not edit the file. `signedIn`, default false, turns “Log in” into “Account” at `/account` and turns the orange pill from “Start playing” at `/register` into “Go to hub” at `/hub`. `headerSlot` is an optional node between the logo and the links. Slice 04 puts “Playing as {name}” there. A page that needs the signed-out shell passes nothing.

The logo keeps the plain `src`. `Logo` uses `next/image` with `overrideSrc`, so the `src` attribute is `/brand/pipquiz-main.png`, as the slice requires, and `srcset` offers resized copies. A browser loads about 24 KB, not the 1.9 MB file. Rejected: `unoptimized`, which sends the whole file to every visitor. `Logo` takes a width of 64, 160, or 280 and works the height out from 2048 by 682.

Icons are one `Icon` component over the two template fonts. Each name maps to a font and a code point. The fonts load through `next/font/local` from `public/brand/theme/icons/`. No icon CSS was copied. An icon is hidden from assistive tech unless it is given a label.

A slide-in from the right runs only at 1200px and wider. The hero art used the template’s fade-in-right, which starts 40px to the right. Below 1200px that start is past the edge of the page, and a phone kept the wider page after the animation ended. Under 1200px the same class rises from below. Rejected: `overflow-x: clip` on the shell, because it would hide a too-wide element from the horizontal-scroll check that slices 18 and 19 rely on.

Entrance motion is CSS only. Nothing needs JavaScript to become visible. `prefers-reduced-motion: reduce` turns off every animation and transition. The scroll reveal moves an element and never fades it.

The `kindness` card is titled “Manners”, the skill name in the plan’s activity table. The ten card titles are Focus, Memory, Logic, Math, Manners, Story, Pencil control, Both hands, Shapes and color, Stop and go. Each card links to `/register` and says “Sign up to try”. None looks like a play button.

Pills are 19px bold. White on the orange token is 3.28 to 1, which passes AA only for large text. White on purple is 5.2 to 1, purple on cream 4.7 to 1, and body grey on cream 6.8 to 1. The design agent measured those. The lead did not re-measure them.

The Flaticon file names itself `flaticon_kidza` in its name table. That text is inside the compressed font. It is not in the page source, a URL, or a text file, and a raw byte search of `public/` and `src/fonts/` does not find it. The file is unchanged from the template.

Two packages were added: `@mui/material-nextjs` 9.4.0, published 2026-08-27, and `@emotion/cache` 11.14.0, published 2024-12-09. The first is MUI’s App Router provider. Both pass pnpm’s release-age check. pnpm wrote no config file.

## 2026-11-26 — Slice 02: model, logo surface, and the asset folder

The user answered three questions after slice 01.

Model. Slices 02 and 17 run on Claude Opus 5.5. The plan named Gemini 4 Hydrogen, and this Cursor session does not offer it. Sentences and tables that still name Gemini 4 Hydrogen mean Claude Opus 5.5. The other slices keep their models.

Logo. `pipquiz-main.png` stays as it is. Every pixel in it is opaque, on off-white `#FDFDFD`, so it is set on a white surface and never straight on the cream page. The header row is already white. The hero logo sits on a white panel. Rejected by the user: waiting for a transparent export, and removing the background from the web copy. If a transparent file later replaces the asset under the same name, the white panel can go.

Pace. The user chose to start slice 02 without waiting to review slice 01, and reviews slice 01 alongside. The stop after each slice still holds for slice 02 onward.

The lead made the next choice, not the user. Template assets go in `web/public/brand/theme/`, with `icons/` and `ornament/` under it. The plan and the slice 02 prompt said `web/public/brand/kidza/`. A page that loads `/brand/kidza/...` has the word Kidza in its source, and the slice’s acceptance test and the orchestrator’s outranking rules both forbid that. The outranking rule wins. The plan line and the prompt line were changed to the new folder. The folder under `assets/` keeps its name.

## 2026-11-26 — Slice 01 scaffold choices

Made while building and reviewing slice 01. Each one is in the code under `pipquiz.com/src`.

Installed versions:

| Package | Version | Note |
| --- | --- | --- |
| Next, `eslint-config-next` | 16.3.5 | The target |
| React, React DOM | 19.2.8 | The target |
| `@mui/material` | 9.4.0 | The target |
| `@emotion/react`, `@emotion/styled` | 11.14.0, 11.14.1 | |
| `@tanstack/react-query` | 5.108.4 | |
| TypeScript | 6.0.3 | 7.0.2 exists. `@typescript-eslint/parser` 8.74.0 requires TypeScript below 6.1.0 |
| ESLint | 9.39.5 | 10.15.0 exists. `eslint-plugin-react` 7.37.5 and `eslint-plugin-jsx-a11y` 6.10.2, which the Next lint config pulls in, stop at ESLint 9 |
| Vitest | 5.1.2 | |
| `@types/node` | 26.6.6 | See the release-age rule below |
| Aspire AppHost SDK, `Aspire.Hosting.PostgreSQL`, `Aspire.Hosting.JavaScript`, `Aspire.Npgsql` | 13.6.4 | The target |
| FluentMigrator, `FluentMigrator.Runner.Postgres` | 8.0.1 | |
| Npgsql, Dapper | 10.0.3, 2.1.100 | |
| xUnit, `Microsoft.AspNetCore.Mvc.Testing` | 2.9.3, 10.0.12 | |
| OpenTelemetry packages | 1.21.0 | |
| PostgreSQL image | `postgres:17` | Ran as 17.12 |

pnpm’s release-age check stays on. pnpm 11 refuses a package version published in the last 24 hours. The scaffold agent pinned `@types/node` 26.6.11, which was hours old. pnpm wrote a `pnpm-workspace.yaml` that exempted that version, and the agent deleted that file. The lockfile it left could not be installed. The pin is now 26.6.6, published 2026-10-28, and the lockfile was rebuilt with `pnpm clean --lockfile` and `pnpm install`. No exemption exists. Later slices pin a version old enough to pass. They do not add `minimumReleaseAgeExclude`, and they do not delete a config file pnpm writes without saying so. Rejected: keeping the exemption, because the check is there to keep a just-published package out.

The migration assembly has an empty baseline, `202611260000_Baseline`. FluentMigrator throws “No migrations found” for an assembly with none, so the runner could not run with zero. The baseline creates no table. Rejected: catching that exception. An empty scan would then pass silently if the assembly were ever wired wrong.

A failed migration exits 1. The AppHost starts the API on `WaitForCompletion(migrations)`, which needs exit 0. The first worker stopped the host in a `finally` and exited 0 on failure, so the API started against a database with no schema. It now logs the failure and sets the exit code. The migration service references Npgsql directly, because FluentMigrator loads that driver by reflection.

The API port comes from its launch profile. `Properties/launchSettings.json` has one `http` profile on `http://localhost:5088` and does not open a browser. Running the API alone and running it under Aspire use the same port. Rejected: `WithHttpEndpoint(port: 5088)` in `apphost.cs` beside a launch profile on 5199.

The proxy only passes through. `/api/<path>` on the web origin goes to `<API_URL>/api/<path>`. There is no `/api/health` alias. The API’s health check is `/health` on the API. The proxy drops hop-by-hop headers both ways. It drops the upstream `content-encoding` and `content-length`, because `fetch` has already decoded that body. It appends each `Set-Cookie` value by itself. It answers 503 when `API_URL` is unset and 502 when the API does not answer, both as problem details. `route.test.ts` covers those cases.

`/health` is a liveness check. It runs the checks tagged `live` and does not open a database connection, so the test needs no database.

`web/AGENTS.md` and `web/CLAUDE.md` stay. `next dev` writes them and writes them again if they are removed.

`pipquiz-main.png` is 2048 by 682. Code that sets a width and a height keeps that ratio. The scaffold page is 560 by 186.

## 2026-11-26 — Doc paths match the current tree

Files that used to live under `ai/prompts/` were moved:

| Old path | Current path |
| --- | --- |
| `ai/prompts/PLAN.md` | `ai/PLAN.md` |
| `ai/prompts/initial.md` | `ai/briefs/initial.md` |
| `ai/prompts/kakooma/*` | `assets/kakooma/*` |
| `ai/prompts/uzzle/*` | `assets/uzzle/*` |

There is no `ai/prompts/` folder. There is no `ai/PipQuiz_MVP_Plan/` folder and no `ASSET_USAGE.md`. The island and unicorn rule is in [plan.md](plan.md) section 1. Kidza is at `assets/kidza`. Older entries that name the old paths are history; use the table above.

## 2026-11-15 — The favicon file is `pipquiz-pq.png`

The user renamed `assets/icon.png` to `assets/pipquiz-pq.png`. It is the same 512×512 pencil-face crop, with a transparent background. Slice 02 copies it to `web/public/brand/pipquiz-pq.png` and keeps that filename. The header logo stays `pipquiz-main.png`. Sentences that still say `icon.png` mean this file.

## 2026-11-15 — First build, fonts, and resume

The user confirmed this before any application code. Slices 06–19 stay written. They do not start until the user asks.

The first build is slices 01 through 05, in this working tree. Finish a slice, stop for review, then start the next. The order is 01, 02, 03, 04, 05. Slice 03 waits until slice 02 has finished, because the auth pages use that shell and both slices share one tree.

Models for that run:

| Slice | Model |
| --- | --- |
| 01 Scaffold | GPT 5.6 Sol |
| 02 Design shell | Gemini 4 Hydrogen |
| 03 Parent auth | Claude Opus 4.7 |
| 04 Child profiles | Claude Opus 4.7 |
| 05 Play contract | Claude Opus 4.7 |

Fonts. Copy Recoleta, GT Walsheim, Flaticon, and Caseicon from `assets/kidza` into the web app. The user confirmed the right to embed those files. Sentences in older entries that name Nunito or Fredoka, or that keep these fonts and icon fonts out of `src/`, are void.

Rewards. Avatar Studio still opens at 24 best stars plus one cleared level in math, memory, and kindness. The six badges and the cosmetic ladder in plan.md stay. Sentences that set the studio at 30 stars, or that drop badges and cosmetics, are void. A finished level still scores 3, 2, or 1. Only the best is kept.

Resume. An unfinished level continues at the same item after a refresh or a later visit. A finished level keeps its best stars. `POST /api/play/sessions` for the same child, activity, and level returns that unfinished session, moves `expires_at` to four hours from now, and does not change `item_index`. An attempt on a session past `expires_at` is 410 until that post renews it. Replaying a finished level starts a new session at the first item.

PipQuiz records stay in this folder. They are not copied into `gretas-game-web/ai/specs/`.

## 2026-11-15 — Kidza is the design template

`pipquiz.com/assets/kidza` is the purchased Kidza theme (Case-Themes 1.0.1). It was bought as the design template for PipQuiz. The site is modeled on that template: layout, color, type, icons, motion, and the decorative graphics in the theme.

Pages are React, not WordPress. Do not run the theme’s PHP. Do copy and use the theme files that are the design: icon fonts, webfonts, decorative SVG and shape images, and the motion in `assets/scss/_effect.scss` and `assets/css/libs/animate.min.css`. The home page follows `assets/kidza/screenshot.png`: scalloped purple bar, hero, cards, icon boxes, orange pills.

This reverses the earlier limit that allowed only three ornament SVGs and kept Flaticon, Caseicon, Recoleta, and GT Walsheim out of the app. Those files ship in the template and are part of the design. Headings are Recoleta. Body text is GT Walsheim. UI icons are Flaticon and Caseicon.

The PipQuiz logo stays `assets/pipquiz-main.png`. Do not use `assets/kidza/assets/img/logo.png`. Do not put the words Kidza or Case-Themes in the public pages. Photographs of people in the theme demo are not PipQuiz art. The hero image is the PipQuiz logo. Play screens keep the template’s buttons, cards, and icons, and they still honor calm mode and reduced motion.

## 2026-11-15 — The favicon is the pencil face from the logo

The favicon is a 512×512 square crop of the pencil face in `assets/pipquiz-main.png`. The page background is transparent. The sticker outline, eraser, eyes, smile, and tip stay. The letters beside the pencil are not in the crop. The file was `assets/icon.png` when this was written. It is now `assets/pipquiz-pq.png`. Slice 02 copies that file to `web/public/brand/pipquiz-pq.png` and does not draw a new icon.

## 2026-11-15 — `pipquiz-main.png` is the site logo

`pipquiz.com/assets/pipquiz-main.png` is the only PipQuiz logo. It is the brand mark on every page of the site: the public home, login, register, account, hub, play, scoreboard, and avatar. The header on each of those pages shows this file and links home.

The web app copies it to `web/public/brand/pipquiz-main.png` and keeps that filename. It is not renamed to `pipquiz.png`, redrawn, or replaced by the Kidza logo, a text title, or `archive/PipQuiz_MVP_Plan/brand/pipquiz-logo-original.png`.

A favicon is the pencil face cropped from this same file: `pipquiz.com/assets/pipquiz-pq.png`, copied to `web/public/brand/pipquiz-pq.png`. The crop does not change the letterforms. The small reaction face in slice 17 sits beside a play card. It is not a second logo, and it does not replace `pipquiz-main.png` in the header.

## 2026-11-15 — Rewards follow the kit ladder

The merge entry above left Avatar Studio at 30 best stars and left badges and cosmetics out. That choice is reversed. The confirmed reward path is the earlier kit’s ladder, with this product’s star math kept.

- A finished level still scores 3, 2, or 1 from misses and hints. Only the best is kept. The kit’s “3 of 4 first tries” rule is not used, because each level has 3 items.
- Avatar Studio opens when the sum of best stars is at least 24 and `math`, `memory`, and `kindness` each have one cleared level. The constant is `Rewards:AvatarStudioStars`.
- Cosmetics unlock at 3, 9, 15, 21, and 30 stars, as listed in [plan.md](plan.md). They are original SVG parts. The unicorn sticker from the kit is a star sticker.
- Six badges, granted once: `first-math`, `first-memory`, `first-kindness`, `story-star`, `three-in-a-row`, `practice-10`.
- A starter face and color can be saved before the studio opens. Studio-only parts cannot.
- The 10-day certificate is after the MVP. The daily plan of two activities stays. Finishing it does not print a certificate in this version.

## 2026-11-15 — The two plans are one contract

`ai/specs/plan.md` is the only build contract. `ai/PipQuiz_MVP_Plan/` was an earlier kit. Its useful rules were merged here. That folder is not in the repo. Agents do not look for it.

The archive was written before this workspace was inspected. It told agents to put PipQuiz inside `gretas-game-web` and `gretas-game-api`, to use EF Core, and to color the site from the logo. This folder already had the inspected stack, the ten activities, the star rule, and the HTTP contract. Those stay.

Brought in from the archive:

- `POST /api/account/password` so a parent can change the password.
- A Speak button on play screens. Browser speech, only after a press, with the prompt still visible.
- `children.sound_on` defaults to false.
- `households.show_family_stars` defaults to true. When false, the scoreboard returns the active child only.
- Abuse checks in plan.md section 8: cross-household ids, a changed `client_seq` body, forged scores, and no answer keys in logs or GET bodies.
- Public launch adds data export and password recovery next to email verification and the legal review. The first demo does not include them.

The archive’s four worlds map onto activities that already had names: Pirate Math (`math`), Memory Garden (`memory`), Kindness Table (`kindness`), Story Dock (`story`). Spot-the-difference is `focus`. The story script stays “Pip and the Extra Cookie.” Levels 4 and 5 stay on the backlog.

Rejected from the archive:

- Greta’s Games as the host repositories, EF Core, Phaser, and `/api/v1` routes that put the child id in the path.
- The cyan and gold palette.
- Age bands 4–5, 6–7, and 8–10. The bands stay Sprout (4–6) and Scout (7–10).
- Loading the archive’s example JSON as content. The shape does not match plan.md section 5.

Void, same day, by the reward entry and the first-build entry: this merge also rejected a 24-star studio and rejected badges and cosmetics, and it told agents to use Nunito and Fredoka and to keep Recoleta, GT Walsheim, Flaticon, and Caseicon out of `src/`. Those sentences are not instructions. The studio opens at 24 stars plus the three tracks. Badges and cosmetics stay. The theme fonts are copied in.

Kidza lives at `pipquiz.com/assets/kidza` (theme 1.0.1). There is no `comps/kidza` directory. Pages are new React. PHP, theme CSS, photographs, and the Kidza logo stay out of `src/`.

Earlier entries that say `comps/kidza`, `ai/specs/pipquiz/`, or `PipQuiz_ChatGPT_MVP_Kit` are corrected here. The earlier kit folder `ai/PipQuiz_MVP_Plan/` was merged and removed; see the 2026-11-26 path entry.

## 2026-11-14 — Root README is the product front door

`pipquiz.com/README.md` is the public entry: mission, audience, activities, planned stack, privacy, and the fact that application code is not written yet. Deeper contracts stay in [plan.md](plan.md). Public claims match [../briefs/elementary-principal.md](../briefs/elementary-principal.md). The README names major versions only. Patch versions stay in the 2026-11-11 stack decision below.

## 2026-11-14 — Principal brief states the public claims

`ai/briefs/elementary-principal.md` is the high-level note for an elementary school leader. It is feedback-seeking, not an adoption offer. Public claims stay inside that brief: practice for ages 4–10, about ten minutes, parent-owned accounts, no public child ranking, no diagnosis, no treatment claim, and no promise that in-app gains transfer to the classroom until that is studied. The first product has no teacher login and no school-held student records. A later school collaboration is a conversation, not a committed feature.

## 2026-11-11 — PipQuiz stays in pipquiz.com

Every plan, prompt, asset, and line of product code for this site lives under `/Users/mattmozer/Dev/scubadiver214/Game Dev/pipquiz.com`.

`gretas-game-web` and `gretas-game-api` are reference only. They are a separate game and have nothing directly to do with PipQuiz. Reading them can show one way to host Next.js with Aspire. That reading does not make them part of this product. No shared code, database, spec folder, or deployment.

## 2026-11-11 — This spec replaces the ChatGPT kit

The kit in `pipquiz.com/ai/PipQuiz_ChatGPT_MVP_Kit/` says the Kidza theme was not supplied and treats Nimora as a vague story brand. Both are wrong for this workspace. Paths named in this entry (`comps/kidza`, `ai/specs/pipquiz/`, the ChatGPT kit folder) are void. Kidza is at `assets/kidza`. Agents follow `ai/specs/` in this repo. Nimora Kid’s live site sells printable workbooks.

## 2026-11-11 — New product tree

PipQuiz code lives at `pipquiz.com/src`:

```text
pipquiz.com/src/
  apphost.cs
  global.json
  api/     .NET 10 solution: Api, Migrations, MigrationService, ServiceDefaults, tests
  web/     Next.js 16 app
```

Aspire runs from `pipquiz.com/src` and points `AddNextJsApp` at `web/`. The web app proxies `/api/*` to `API_URL`. The proxy must forward every `Set-Cookie` from `getSetCookie()`, because the Fetch `Headers` API drops or collapses that header.

PipQuiz’s own stack: Minimal API, Dapper, FluentMigrator, Aspire AppHost, Testcontainers xUnit, pnpm, Vitest, MUI, TanStack Query, `output: "standalone"`.

Versions to target, noted while reading the reference apps on 2026-11-11: Next 16.3.5, React 19.2.8, MUI 9.4, pnpm 11.18, .NET SDK 10.0.100, Aspire 13.6.4, PostgreSQL 17. Those numbers are a starting point for PipQuiz’s own projects. They are not a link to the other repos.

## 2026-11-11 — Parent is the only login

Accounts are parents. A child is a row scoped by `household_id`. The active child is an HttpOnly cookie set by the API, so two browsers in one household can play as different children. There is no child password and no public child profile.

Store the parent email, password hash, display name, and `consent_at`. Store the child’s display name and age band (`sprout` ages 4–6, `scout` ages 7–10). Do not store a birth date, a diagnosis, a photo, or a school.

Password hashing uses `PasswordHasher<T>` from `Microsoft.Extensions.Identity.Core`. Persistence stays Dapper plus FluentMigrator. Full ASP.NET Identity with EF was rejected so the API keeps one data access style.

Registration includes a required checkbox: the adult confirms they are the parent or guardian. Email delivery of a verification link is post-MVP. The production gate refuses a real-child launch until a lawyer has reviewed consent and a verifier is actually sending mail.

## 2026-11-11 — Server owns answers, stars, and unlocks

Answer keys live only in `pipquiz.com/src/api` content files. The web app renders prompts the API returns. Clients send an attempt body. The server decides correct or not, writes stars, and advances checkpoints.

Stars for a finished level, kept as the best score, never summed across replays:

- 3 — finished with no misses and no hints
- 2 — finished, and misses plus hints are at most the item count
- 1 — finished otherwise

A wrong answer coaches and stays on that item. Nothing takes stars away. No fail timer. Scout may see “that took N seconds” after the fact. Sprout does not.

Void: this entry used to unlock Avatar Studio at 30 stars and a certificate after 10 days. The studio rule is 24 best stars plus one cleared level in math, memory, and kindness. The certificate waits until after the MVP. The 3, 2, and 1 star bands above still hold.

The daily plan is two activities, different skills, matching the child’s age band, stable for that child and UTC date.

## 2026-11-11 — Nimora skills become original activities

Nimora’s public product (fetched 2026-11-11 from https://nimorakid.com/en-us) is a PDF or printed workbook: about 10 minutes a day, two age editions, seven skills (Focus, Memory, Logic, Pencil Power, Two Hands, Shapes & Colors, Stop & Go). The site says it is not a medical or educational treatment.

PipQuiz builds original browser activities for those skills, plus the math island, manners table, and one branching story from `pipquiz.com/ai/briefs/initial.md` (moved from `ai/prompts/initial.md`). Do not copy Nimora page layouts, characters, names, worksheets, or the YouTube, Facebook, and Instagram material linked in that prompt.

Pencil Power becomes a thick on-screen path the child traces. Two Hands becomes two large buttons and a left/right pattern. Physical cross-crawl and occupational-therapy worksheets stay out. The screen cannot coach real handwriting or bilateral body exercises, and copying a therapy protocol would overclaim.

## 2026-11-11 — Kidza is a look, not a codebase

`pipquiz.com/comps/kidza` is the Case-Themes Kidza WordPress theme the user purchased (style header: version 1.0.1, GPL-2.0+, ThemeForest). Use it as a visual reference:

- pale cream page
- purple utility bar with a scalloped lower edge
- dark headlines, muted body text
- orange pill buttons
- white rounded cards
- a hero with type on one side and art on the other
- a simple footer

Observed theme hexes in `comps/kidza/assets/scss/_options.scss`: ink `#070713`, muted `#4B5563`, orange `#F15F25`, purple `#6754E9`, deep blue `#385469`, page `#fff`. The homepage screenshot is cream rather than pure white. PipQuiz tokens are in [plan.md](plan.md). They are close to that palette on purpose.

Do not copy Kidza PHP, JavaScript, demo photographs, or the Kidza logo into `src/`. Write new React components. No stock photos of children. The later Kidza entry reverses the font and icon-font ban: Recoleta, GT Walsheim, Flaticon, and Caseicon are copied in. The path in this entry (`comps/kidza`) is void. The theme is at `assets/kidza`.

## 2026-11-11 — One production illustration

`pipquiz.com/assets/pipquiz-main.png` is the logo: a pencil character forming the word PipQuiz. Use that file for the brand. `assets/example1.png` (island) and `assets/unicorn.png` are mood only. Do not ship them as maps or characters until the owner confirms commercial rights. The same rule is in [plan.md](plan.md) section 1.

In-game reactions use a small original SVG pencil face (idle, cheer, think, oops). CSS can bounce the wordmark. The raster logo’s eyes cannot blink, because they are baked into the PNG.

## 2026-11-11 — Payments, AI books, and cartoons wait

The business may charge for membership later. MVP households are free. Schema includes `households.plan` defaulting to `free`. No Stripe, no price page that takes a card.

Personalized AI storybooks, a cartoon library, open chat, public leaderboards, teacher accounts, and ads are out of the MVP. One authored branching story ships now.

## 2026-11-11 — Game pages do not share a registry file

Each activity owns `web/src/features/<skill>/` and `web/src/app/play/<skill>/page.tsx`. Each calls the shared session hook from slice 05. Content JSON is loaded by scanning `api/PipQuiz.Api/Content/<skill>/`. Parallel agents must not edit `Program.cs`, the session DTO files, or a central renderer map.

## 2026-11-11 — Cookies through the Next proxy

The Fetch `Headers` API drops or collapses `Set-Cookie` when headers are copied wholesale. PipQuiz’s proxy must forward every value from `upstream.headers.getSetCookie()`. The auth slice owns that inside `pipquiz.com/src/web` only.
