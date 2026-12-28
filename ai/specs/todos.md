# PipQuiz — todos

The numbered roadmap is ready for local review. See [phase checks](phases.md) and [release notes](../../src/RELEASE.md) for the remaining launch work.

## Admin emails · 2026-12-27

- [ ] Run migration `202612271800` on Railway, then have `jesfdavis@gmail.com` sign in with a verified parent account

## Support queue · 2026-12-27

- [x] Local staff inbox redesign, pin, archive, and newest-first thread
- [ ] Apply migration `202612270000` on Railway with the next API deploy, then confirm live `/admin/support`

## Hint narration · 2026-12-23

- [ ] Deploy migration `202612240000` on Railway, then confirm production Hint me plays and no longer says “Pip narration is off for this player.”

## Pip teaches through motion

Plan: [Pip teaches through motion/plan.md](Pip%20teaches%20through%20motion/plan.md). Not started.

- [ ] Smallest slice: `features/pip/lessons/angles.ts` and its test. Geometry only.
- [ ] Three local `af_heart` reads of the angle script. Default to take A if listening is inconclusive.
- [ ] Dev-only playable angle lesson, one clock, prediction, retry, replay.
- [ ] Connect the hold to Pirate Math `math-sprout-1-1` behind `PIPQUIZ_MOTION_LESSON`.
- [ ] Second lesson: 8 + 5 on a ten-frame, cues `fill` and `left`.
- [ ] Keyboard, reduced motion, missing audio, phone and desktop recordings.

## Pip companion — completed 2026-12-12

[Prompt 20](prompts/20-pip-companion.md) covers the character, server catalog, interactions, preferences, transcripts and checks.

- [x] Slice 20 character foundation
- [x] Slice 21 speech bubble
- [x] Slice 22 engagement engine
- [x] Slice 23 backend and persistence
- [x] Slice 24 account preferences and transcripts
- [x] Slice 25 contextual lines
- [x] Slice 26 hardening, including the principal-brief sentence
- [x] Load real stars and badges in `PipProgressSnapshot` and call `IPipEventSink` inside the level-clear transaction.

The headings below are groups of slices. The phase numbers in [phases.md](phases.md) are the slice numbers.

## First run — platform, then review

The remaining work was authorized together for a single review.

- [x] Contract repair on 2026-11-15: one reward rule, font embedding confirmed, resume the same item, session write rules, account-page ownership
- [x] Slice 01 scaffold, 2026-11-26.
- [x] Slice 02 design shell, 2026-11-26.
- [x] Slice 03 parent auth, 2026-11-28.
- [x] Slice 03b email verification, 2026-11-28.
- [x] Slice 04 child profiles, 2026-12-03.
- [x] Slice 05 play contract, 2026-12-12. Ready for review.

## Railway hosting (2026-11-28)

- [x] Dockerfiles, railway config files, compose smoke file, and [deploy/railway.md](../../deploy/railway.md)
- [x] Local `docker compose` smoke: migrations exit 0, API `/health`, web 200
- [ ] Create the Railway project: Postgres + migrations + api + web, with Root Directories and config paths from the runbook. Railway’s commits say this exists. Tick it once the services are checked
- [ ] First successful Railway deploy of migrations, then api, then web. Record a check of the live site: `/health`, register, the verification mail, and a contact message
- [x] Mail provider chosen: Mailgun (2026-11-29). Since 2026-12-03 the API uses Mailgun’s HTTP API when `Email__Mailgun__ApiKey` is set, because Railway blocks SMTP on its cheaper plans. Values in [deploy/railway.md](../../deploy/railway.md)
- [ ] Set `Email__Mailgun__ApiKey`, `Email__From`, and `Email__PublicBaseUrl` on the Railway `api` service (sandbox domain until DNS verifies, then `mg.pipquiz.com`)
- [x] Fix the shared rate-limit bucket on Railway. The web process sets the client address, and the API trusts it from a private-network peer (2026-12-14). Not measured on the live site
- [ ] On the live API, sign in, redeploy, and confirm the same browser is still signed in. The process now refuses to start without `DataProtection__CertificatePem`
- [ ] Rotate any Mailgun keys that were pasted into chat
- [ ] After GoDaddy verification: switch From/SMTP login to `pipquiz.com`, confirm SPF/DKIM/DMARC, send one real verification email

## Left over from slice 03b

- [x] The Aspire pins. Moved to 17.0.0 on 2026-11-28 at the user’s request. The advisory row in [bugs.md](bugs.md) is closed.
- [ ] Update the .NET SDK on this machine. It is 10.0.401 with the 10.0.12 runtime, and NuGet has 10.0.15. The AOT compiler package at 10.0.12 has a high-severity advisory, [GHSA-p3jp-9v83-76w9](https://github.com/advisories/GHSA-p3jp-9v83-76w9). The app host no longer uses that package. The projects still pin `Microsoft.AspNetCore.OpenApi`, `Microsoft.AspNetCore.Mvc.Testing`, and `Microsoft.Extensions.Hosting` at 10.0.12, and `dotnet list package --vulnerable` reports none for the API project.
- [ ] `gretas-game-api` pins the same Aspire 13.6.4 packages that had the advisory here. It is a separate product and was not touched.
- [ ] Send one message through the real mail provider once it is chosen. TLS, a login, and delivery to a real inbox have only been run against Mailpit, which uses none of them.
- [ ] The mail is sent inside the register request. A mail host that hangs makes register take 10 seconds. Move the send behind a queue if that ever shows up.
- [x] Checked the verification page and the used-link message at 390px.
- [x] Slice 04 attaches `RequireVerifiedEmail()` to `POST /api/children` and tests the 403 on that route. Its prompt says so.

## Left over from slice 03

Before a public launch. None of these blocks the local demo.

- [x] The Next server replaces `X-Forwarded-For` from the socket, or from `X-Real-IP` when that socket is a private proxy (2026-12-14). A caller-supplied header is not the bucket.
- [x] The API trusts `X-Forwarded-For` from loopback and from a private-network peer (2026-12-14). A public peer is not trusted.
- [x] Cookie keys are stored in PostgreSQL and must be encrypted in Production. A live redeploy check is still under Railway hosting above.
- [ ] Decide whether Log out should cancel the session on the server. Today it clears the cookie in that browser only. The entry in [decisions.md](decisions.md) says why and what it would take.
- [ ] Decide whether login also needs a limit per email. The limit today is per caller IP, so guesses spread across many addresses are not slowed.

For a later slice:

- [x] The signed-in header opens `/hub`, verified 2026-12-12.
- [x] Chrome Enter checks passed on register, login, password confirmation and change, and account deletion.
- [ ] The forms and `AccountSecurity` have no component test. The helpers do. The first-demo path is covered in slice 19.

## Left over from slice 02

- [x] Link the public [privacy draft](../../src/web/src/app/(marketing)/privacy/page.tsx), [About Us](../../src/web/src/app/(marketing)/about/page.tsx) and Contact pages from the footer (2026-12-13).
- [ ] Before launch, complete the privacy notice with operator contact details, confirm providers and retention periods, and finish the children’s privacy review. Verify that `/contact` delivers to `support@mg.pipquiz.com` in production.
- [x] Orange primary controls and pill links use 19px bold text.
- [ ] Web component tests. Vitest has no config for the `@/` path alias, so `Shell` and the home page have no unit test. Add `vitest.config.ts` with that alias in the first slice that needs a component test. Slice 03 did not need one: its tests cover plain functions and use relative imports.
- [x] `/login` and `/register` return 404 until slice 03. Both exist now.
- [x] Calm mode leaves a still launcher. No unsolicited conversation opened.

## The user decided before slice 02

Answered on 2026-11-26. The entry is in [decisions.md](decisions.md).

- [x] Slices 02 and 17 run on Claude Opus 5.5.
- [x] The logo file stays as it is and sits on a white surface.
- [x] Slice 02 starts without waiting for the slice 01 review.

## Phase 1 — scaffold

- [x] Create `pipquiz.com/src` from slice [01](prompts/01-scaffold.md)
- [x] `aspire run` shows API health and a Next page whose logo is `pipquiz-main.png`

## Phase 2 — shell and accounts

- [x] Design shell, slice [02](prompts/02-design-shell.md)
- [x] Parent auth, including password change, slice [03](prompts/03-parent-auth.md)
  - [x] Settle who sets the caller IP. The Next server replaces `X-Forwarded-For` before the API sees it. The API trusts one hop from loopback or a private-network peer (2026-12-14).
  - [x] The Testcontainers tests run the real migration runner, so a broken migration fails a test and not only `aspire run`.
- [x] Child profiles, slice [04](prompts/04-child-profiles.md)

## Left over from slice 04

- [ ] On Railway, redeploy `migrations` before the API that has the children routes. The API answers 500 on `/api/children` until the `children` table exists.
- [x] Verified the empty Children card and saved a profile edit with Enter.
- [ ] Decide whether the parent should see calm mode and sound on each child’s card, not only inside Edit.

## Phase 3 — play contract

- [x] Session, attempt, star, and content scanner, slice [05](prompts/05-play-contract.md)
- [x] Hub and daily plan, slice [06](prompts/06-hub-daily.md), 2026-12-12. Ready for review.

## Phase 4 — activities (parallel after phase 3)

- [x] Focus Find, slice [07](prompts/07-focus.md), 2026-12-12. Ready for review.
- [x] Memory Garden, slice [08](prompts/08-memory.md)
- [x] Logic Lagoon, slice [09](prompts/09-logic.md)
- [x] Pirate Math, slice [10](prompts/10-math.md)
- [x] Kindness Table, slice [11](prompts/11-kindness.md)
- [x] Story Dock, slice [12](prompts/12-story.md)
- [x] Pencil Path, Both Hands, Shape Shop, slice [13](prompts/13-pencil-hands-shapes.md)
- [x] Stop & Go, slice [14](prompts/14-stop-go.md)
- [x] Mascot reactions, slice [17](prompts/17-mascot-motion.md)

## Phase 5 — household loop

- [x] Scoreboard, badges, family-stars toggle, slice [15](prompts/15-scoreboard.md)
- [x] Avatar Studio, cosmetics, and badge grants, slice [16](prompts/16-avatar.md)

## Phase 6 — release gate

- [x] Responsive and accessibility pass, slice [18](prompts/18-a11y.md)
- [x] End-to-end demo and production gate, slice [19](prompts/19-e2e-gate.md)

## After the MVP

- [ ] Levels 4 and 5 for every activity (slices ship 3)
- [ ] A certificate after 10 distinct days with a finished daily plan
- [x] Mail provider chosen: Mailgun (SMTP). Locally Mailpit still catches mail under Aspire.
- [ ] Finish GoDaddy DNS + SPF/DKIM/DMARC for the sending domain, then send one real verification email on Railway
- [x] Password recovery that sends mail (2026-12-06). On Railway, redeploy `migrations` before the API that has these routes.
- [x] Parent export of the household’s progress counts, with charts and a CSV download (2026-12-14). Questions, answers, and chats are not in the file.
- [ ] Legal review before any real child uses a public site
- [ ] Membership billing behind `households.plan`
- [ ] A small library of authored stories (still no open chat, no child photos, no generative story about the real child)
- [ ] Original cartoon-style story pages, still not Nimora’s characters
