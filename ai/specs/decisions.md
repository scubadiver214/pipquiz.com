# PipQuiz — decisions

Newest first. Reverse a choice by adding a new entry. Do not silently switch.

If an older entry disagrees with the entry below, follow the entry below and [plan.md](plan.md).

## 2026-12-27 — Admin grants live in admin_emails

Hint review and the support queue treat a verified parent as admin when the email is in `admin_emails` or in `Admin:Emails` / `Support:StaffEmails`. Migration `202612271800` seeds `mattmozer@gmail.com` and `jesfdavis@gmail.com`. The Admin header link follows `canReviewSupport`.

## 2026-12-27 — Staff queue identifies the parent by registered name and email

`/admin/support` shows the household display name and account email for a registered parent. Guest contact threads keep the name and email from the form. The contact-form name no longer replaces the registered name.

## 2026-12-27 — Staff support is a two-pane inbox

`/admin/support` lists conversations on the left and the open thread on the right. Unread rows are marked. Newest conversations sit at the top. Newest messages in the staff thread sit at the top, with the reply box stuck above them. Staff can pin an unresolved thread so it stays at the top of the inbox, and Archive moves a resolved thread out of the inbox. The parent `/contact` inbox is unchanged.

Rejected: keeping the shared stacked-filter form on the staff page, because the queue has to be readable without learning that form. Pin is stored on the thread so a reload keeps it.

## 2026-12-23 — Existing profiles get teaching sound on

Hint me narration plays only when the child’s Sound, Pip Sound, and Pip Narration are all on. New profiles already start that way. Profiles created while those switches defaulted to off kept the muted values, so production Hint me showed “Pip narration is off for this player” even when Account said Sound on. Migration `202612240000` turns Sound, Pip Sound, and Pip Narration on for every existing profile. Parents can still turn any of them off in Account.

Rejected: leaving existing rows muted, because the old false values were defaults rather than a recorded parent choice. Also rejected: making Hint me ignore Pip Narration, because that switch is the control for spoken teaching.

## 2026-12-23 — Play screens keep a short gap around the level crumb

The shared play chrome now uses an 8px gap from the header to the activity crumb, a 48px crumb link, and an 8px gap from the crumb to the play card. The old 64px crumb and the large `clamp()` margins left a tall empty band on Story Dock and the other activities that share that chrome.

Rejected: leaving the 64px touch token on the crumb, because the Nori chrome already uses 48px header controls and the empty band was the reported problem. Answer buttons keep their existing sizes.

## 2026-12-16 — Pip’s motion lessons stay inside the current coach

The scissors performance is a development preview, not a new game. The first live adapter is Pirate Math item `math-sprout-1-1` (8 + 5, tempting choice 12). The ten-frame scene for that item comes after the preview. The performance rig is `PipArt`. `assets/pip-mascot.svg` stays the logo. No motion library. The voice stays the local Kokoro `af_heart` take until a listening review picks another read. An automatic lesson does not spend a hint. Help opened before any miss still spends one hint, once. The pilot stores no dialogue and adds no table.

Rejected: an angle activity in the catalog, attaching the scissors script to the coin question, Framer Motion or Lottie, and cloning the reference reel. The reel was not played for this plan.

The build order is in [Pip teaches through motion/plan.md](Pip%20teaches%20through%20motion/plan.md).

## 2026-12-16 — Account changes ask for the password again

Changing the password requires the current password. The account form also asks the parent to type the new password twice. The second value stays in the browser. Deleting the account requires the parent password. Typing DELETE is not enough. A wrong or missing password is 401 and the household stays.

Parent mode still lasts 14 days after login. These two actions do not trust that session by itself.

## 2026-12-16 — Ages are 7 to 12

The live site, account labels, and README use Sprout for ages 7–9 and Scout for ages 10–12. Sentences in older entries that say ages 4–10, Sprout 4–6, or Scout 7–10 are void. Star Watch is for Sprout profiles in that 7–9 band. It is not a separate 7–8 group.

## 2026-12-14 — Parent progress export

A verified parent opens **Charts and download** from Account or the Parent Dashboard. The page reads the same report as the dashboard. It draws puzzles solved as bars, a practice timeline by game and day (by week when the range is longer than three weeks), and a table grouped by game, skill, or week. **Download CSV** saves those counts.

The file does not include questions, answers, message text, or Pip chats. The report query already keeps those in the database. This is the household progress export named for public launch. It is not a full copy of every stored row.

Rejected: a spreadsheet application inside the site, and a chart library. The page uses the report the API already returns, plus one `marks` list of solved counts per game and day.

## 2026-12-14 — Open bugs in bugs.md

Five open rows. Four are closed in code. The apex forwarder is not this app.

Mail. `Email:PublicBaseUrl` whose host is `pipquiz.com` is stored as `https://www.pipquiz.com` (scheme kept). `proxy.ts` answers that host with 308 to the same path on `www`. The live apex name still points at an EC2 forwarder that only redirects `/`. That row stays open until DNS changes.

Caller IP. On each Node request, `X-Forwarded-For` is replaced. A public or loopback socket uses that socket address and ignores `X-Real-IP`. A private socket uses `X-Real-IP` when it is one address, because Railway’s public edge overwrites that header. The API trusts the header from loopback and from private networks (`10/8`, `172.16/12`, `192.168/16`, `fc00::/7`), one hop, and ignores it from a public peer. A second service on the private network can still name a bucket.

Session keys. Production does not start unless `DataProtection:CertificatePem` contains a certificate and a private key. The key ring stays in PostgreSQL. A second process with the same database and certificate still accepts the cookie.

Logo. The canvas of `pipquiz-main.png` is transparent. The sticker outline stays. This reverses the 2026-11-26 choice to keep the opaque file and put it only on white.

## 2026-12-06 — Pip’s lines live on the server

Slice 23 stores preferences, transcripts, and celebration events per child. Pip’s sentences are catalog ids. A request cannot include the sentence Pip will say. With history off, the two turns still return lines and write no conversation or message rows. Recent starter ids are still updated.

`builder.AddPip()` runs before the app is built so the `pip` rate-limit policy exists. It only adds that policy. The auth rejection handler stays as it was. `MapPipEndpoints()` is the route line.

A chat with history off has no row to look up, so the second turn trusts the quick-reply id and does not require a stored conversation. With history on, a missing or finished chat is refused.

## 2026-12-06 — Hiding Pip says why

The corner control reads “Pip is here to help.” and “Hide for a quiet screen.” It still hides Pip until the next full page load. The words tell a child that Pip is a helper, and that hiding Pip is for a quieter screen.

Rejected: “Not now”, which did not say what the button does.

## 2026-12-06 — The on-screen Pip is `pip-mascot.svg`

The corner character uses `assets/pip-mascot.svg`, copied to `web/public/brand/pip-mascot.svg`. The favicon stays `pipquiz-pq.png`. The header logo stays `pipquiz-main.png`. The SVG is loaded as an image, so its gradient ids stay inside that file.

This replaces the companion file named in the `pipquiz-pq.png` entry below. That entry still describes the favicon.

## 2026-12-06 — Slice 20 shows one Pip in the corner

Built the character only. The host is a client child of the signed-in `QueryProvider`. It reads the existing `["children"]` query and renders when one child is active.

The character button is named "Talk to Pip" and, in this slice, plays the wave again. "Not now" is a separate button. It hides Pip until the next full page load. That flag lives on the module, not in browser storage. A second host gets no claim, so it renders nothing. The claim is tested without rendering, because the web app has no DOM test renderer.

The entrance runs inside a fixed frame with overflow hidden, so a peek or a bounce cannot widen the page. The idle bob is 4px, and the placement cap keeps that peak at or below 40% of the viewport height.

Rejected: `next/image` for this picture. It would change the `src`. The file is already at `/brand/pipquiz-pq.png`.

## 2026-12-06 — Pip’s picture is `pipquiz-pq.png`

The on-screen character uses `assets/pipquiz-pq.png`, the 512×512 transparent pencil face. The web app already has that file at `web/public/brand/pipquiz-pq.png`, and the favicon uses it too. Slice 20 shows that same URL. It does not copy the file again and it does not write a second filename.

The earlier sentence in the entry below that names `pip_screen_character.png` and a 67×98 sticker is void. That small file is not the companion. The header logo is still `pipquiz-main.png`.

The motion marks beside the pencil are part of this picture. They travel with the whole image. Display size is 120px below 600px and 156px from 600px up, a square.

## 2026-12-06 — Pip is a scripted companion on signed-in pages

The user asked for Pip, the pencil sticker, as an interactive character: a corner presence, a typewriter bubble, short conversations, saved transcripts, and account settings. The plan is [prompts/20-pip-companion.md](prompts/20-pip-companion.md) and [plan.md](plan.md) section 11. No application code was written with that plan.

The picture is `assets/pipquiz-pq.png`, already published at `web/public/brand/pipquiz-pq.png`. See the entry above. It is not redrawn and it is not the header logo. Motion is a CSS transform of the whole picture, because the eyes and arms are part of the one image. Slice 17’s SVG mood face stays the in-play side face when that slice is built. Pip does not mount on `/play/**`.

Pip mounts once, in `(app)/layout.tsx`, and only while a child is selected. Login, marketing, and recover pages do not mount it. A parent reviews transcripts for any of their children. A live turn is stored only for the active child.

Pip’s lines are catalog ids chosen by `IPipReplySource` on the server. `ScriptedPipReplySource` is the only implementation. The client sends a trigger, a quick-reply id, or the child’s text. It does not send Pip’s sentence. A model-backed source can replace the scripted one later, on the server, if the user asks. This feature does not add a model, a key, or a browser call.

Celebrations wait for `IPipEventSink`, which play code can call after slice 05. The browser cannot insert those rows. Until play exists, the snapshot of stars and badges is empty, and the catalog does not invent a score.

Preferences are one row per child. History off stops new transcript rows and keeps old ones. Enabled off removes the character. Calm mode forces a still sticker and blocks unsolicited appearances. The child can still open Pip.

Typed text is capped at 280 characters. An email or a phone-like number is stored as `[not kept]`. Logs do not contain message text or the child’s name. Delete is a hard delete, and deleting the child cascades.

This narrows the 2026-11-11 note that open chat is out of the MVP. Chat between children, a public thread, and an open model are still out. The companion is household-only and scripted. The principal brief is updated when the feature ships, not before.

Rejected: animating the sticker by slicing the PNG; putting Pip on the play screen; letting the client choose Pip’s words; storing transcripts in the browser; a second mascot mount; an LLM in this feature; editing `AccountSecurity.tsx` to add the two account cards.

## 2026-12-06 — Changing a password starts with a login

On `/account`, “Change your password” asks for the current password and logs in with the account email before it shows a new-password field. The login call is `POST /api/auth/login`. Only after that succeeds does the page send `POST /api/account/password` with that same password and the new one. The current password stays in memory for that second call and is cleared when the new password is saved, or when the change comes back 401. A reload starts at the login step again.

Rejected: showing both fields at once, which is what the card did before. Rejected: sending the parent to `/login` and back. They stay on the account page.

## 2026-12-06 — Home and contact follow the session

The marketing layout reads the session and passes `signedIn` into the shell. A parent with a session sees “Account” (`/account`) and “Go to hub” (`/hub`). With no cookie, or a cookie the API rejects, the bar says “Log in” and “Start playing”. These pages stay public. They do not redirect.

Rejected: asking `/api/auth/me` from the browser after the page loads. The bar would say “Log in” first, then change.

## 2026-12-06 — Reset asks the parent to type the password twice

The form on `/reset-password` has a second field, “Confirm password”. Save stays on the page when the two values differ and shows “Those passwords do not match.” The API still receives `{ token, newPassword }` only. The second value never leaves the browser.

Rejected: checking the match on the server. That would change the reset contract for a typo the page can already catch.

## 2026-12-06 — Password recovery pauses per caller

A parent who forgot the password asks at `/recover`. If the address has an account, the API mails one link, `{Email:PublicBaseUrl}/reset-password?token=…`, good for one hour. The page that opens does nothing until the parent chooses a new password and submits, so a mail scanner cannot reset the account. The answer is 204 whether or not the address exists.

The bot rule is per caller IP, not for the whole site. Three different addresses in a rolling minute are allowed. A fourth different address pauses recovery for that caller for five minutes and sends nothing. Repeating one address does not count as a new one, and does not send another mail inside 60 seconds. One bot must not be able to turn recovery off for every parent, which a single site-wide pause would do.

A successful reset signs that browser in, drops every older session (the password hash is the session stamp), and marks the email confirmed if it was not. The inbox just proved it owns the address.

## 2026-12-06 — A contact note can be copied to the sender

The contact form has a checkbox, “Send a copy of this message to me”, off by default. When it is on, the address on the form is a blind copy of the one message sent to `support@mg.pipquiz.com`. It is the same message, not a second write-up, and it goes out in the same send, so a failure sends neither. The copy is skipped when that address is the support inbox.

Rejected: a second email with its own subject. That is a different message, and a failure of the second send would leave support with a note the sender never saw.

## 2026-12-03 — Confirmation links use www.pipquiz.com

The live site is `https://www.pipquiz.com`. The apex host redirects `/` and 404s every other path, including `/verify`. `Email:PublicBaseUrl` in production must be `https://www.pipquiz.com`. The runbook had said `https://pipquiz.com`. That value built links that never reach the app.

## 2026-12-03 — Slice 04 child profiles choices

The user asked to begin the next slice and named 03. Slices 03 and 03b were already built and committed, so the lead ran 04, the next one in order. The lead made these choices before and during the build.

- A child in any response is `{ id, displayName, ageBand, calmMode, soundOn, active }`. `active` is true for the child in this request’s valid `pq_child` cookie. `household_id`, `clear_streak`, and `avatar` are never sent. The list is in creation order.
- A child id that exists in another household is 403 and changes nothing. An id that exists nowhere is 404. Every write also carries `household_id` in its `WHERE`, so a slip in a handler cannot reach another household’s row. The 403-versus-404 split tells a caller that some id exists. The contract asked for 403, and child ids are random, so this was kept.
- At most six children. The insert locks the household row, counts, and inserts in one transaction, so two requests at once cannot make a seventh. The concurrent test holds a table lock that stops each add between its count and its insert, and releases it once all eight are waiting in the database. Without that, the requests never overlapped and the test passed with no protection.
- `pq_child` holds the child id in plain text, HttpOnly, SameSite=Lax, Path=/, Secure in Production, and lasts 14 days from when it is set. It is not signed: every read checks that the child belongs to the session’s household, which a signature would not add to. `HttpContext.ActiveChildAsync()` is the only reader. A cookie that names no child of this household is treated as absent and cleared.
- Deleting a child clears `pq_child` only when it names that child. Another browser’s stale cookie is cleared the next time it reads the list.
- Only `POST /api/children` needs a confirmed email. An unconfirmed parent has no children, so the other routes have nothing to act on.
- `Program.cs` gained `app.MapChildrenEndpoints()` and its `using`, and no service registration: the handlers take the data source directly.
- The add form sends a name and an age band only. New profiles start with calm mode and sound off, and the parent changes them with Edit. The first pass also showed the two switches on the add form and sent a second request to apply them, which could fail after the child already existed. Rejected: widening `POST` to take the two switches, which would change the contract for a convenience.
- `AccountSecurity.tsx` (slice 03) gained one optional `children` prop, rendered after the email notice. That puts the children card under the greeting, not under “Delete account”. Nothing else in that file changed.
- After add, edit, delete, or select, the page refetches the list and calls `router.refresh()`. That re-renders the server layout, so “Playing as {name}” in the header changes without a reload. Checked in the browser.
- The migration is numbered `202611280200`, after the email-verification one. On Railway, deploy `migrations` before the API that has these routes.

## 2026-12-03 — What the Railway deploy changed

The user deployed on Railway, and Railway’s agent pushed four fixes (pull requests 1 to 4) that change earlier entries. The lead recorded them after pulling. The lead read the code and ran the suites (76 API tests, 24 web tests, all passing). The lead has not looked at the live site.

Mail can go over Mailgun’s HTTP API. Railway’s Free, Trial, and Hobby plans block outbound SMTP, and the contact mail timed out connecting to `smtp.mailgun.org:587`. When `Email:Mailgun:ApiKey` is set, the API posts to `https://api.mailgun.net/v3/<domain>/messages` over HTTPS with basic auth and needs no SMTP host. The domain is the one in `Email:From` unless `Email:Mailgun:Domain` is set. `Email:Mailgun:BaseUrl` covers an EU domain. Without the key, SMTP is used as before, and Mailpit still catches mail locally. The startup check still requires `Email:From` and `Email:PublicBaseUrl` outside Development, and now also a Mailgun domain when the key is set. This reverses “Rejected: adding RestSharp and calling `https://api.mailgun.net`” in the 2026-11-29 Mailgun entry and “Mailgun’s HTTP API” in the 2026-12-03 contact entry. No RestSharp: it is one `HttpClient` call in `Email/MailgunEmailSender.cs`, with the same 10-second limit as SMTP.

The API’s Railway config file is `src/api/railway.api.toml`, not `src/api/railway.toml`. Railway loads a file named `railway.toml` for every service whose root holds it, so the migrations service, which shares the `/src/api` root, built the API image. A file with any other name is loaded only by the service that names it.

The connection string is built from Railway’s `PG*` variables in key-value form, `Host=…;Port=…;Database=…;Username=…;Password=…`. `DATABASE_URL` is a `postgresql://` URL, and Npgsql rejects it. This corrects “Map Railway’s `DATABASE_URL` into that key” in the 2026-11-28 Railway entry. The key is still `ConnectionStrings__pipquiz`.

The web image’s pnpm cache mount id starts with `s/<serviceId>-`. Railway refuses a cache mount without that prefix.

The API binds to `PORT` when the host sets it. Aspire and the launch profile still use 5088 locally.

What this means on Railway, found by the lead and filed in [bugs.md](bugs.md), not yet measured on the live site:

- The API trusts `X-Forwarded-For` only from loopback. On Railway the API’s caller is the web container over the private network, so the header is ignored and every visitor shares one rate-limit bucket. Ten logins, registrations, password changes, deletes, verifies, or contact messages in a minute, across the whole site, turn everyone away for the rest of that minute.
- The cookie keys are not stored anywhere that survives a deploy, so each API deploy signs every parent out.

Both were pre-launch todos when the site ran only locally. With a public deploy they are defects. Fixing them is a decision about trusted proxy addresses and key storage, and it is not part of slice 04.

## 2026-12-03 — Contact mail goes to support@mg.pipquiz.com

There was no contact form. The user wants a send from the site to `support@mg.pipquiz.com` so the Mailgun route can forward it to Gmail.

The recipient is a constant on `POST /api/contact`. It is not a setting: a visitor must not be able to pick the destination, and this address is the one the route already matches. `Email:From` stays the Railway SMTP identity (`PipQuiz <support@mg.pipquiz.com>` once the sandbox is retired). The address typed in the form is Reply-To only.

Rejected: a new `Email:Inbox` setting, Mailgun’s HTTP API, and a privacy page (not asked). (Mailgun’s HTTP API was taken up later the same day, because Railway blocks SMTP. See the entry above.) The contact route shares the existing auth rate limit (10 requests a minute per caller IP).

## 2026-11-29 — Railway Root Directory stays `/src/api` and `/src/web`

The migrations service has never deployed. Staged dashboard Root was `/`. GitHub (what Railway builds) still copies `PipQuiz.sln` and `src/PipQuiz.*` with context `/src/api`. The Railway agent’s staged fix is the right one: **Root Directory `/src/api`**, Dockerfile `Dockerfile.migrations` (api: same root, Dockerfile `Dockerfile`; web: Root `/src/web`, Dockerfile `Dockerfile`). Config-as-code paths stay `/src/api/railway.migrations.toml` and `/src/api/railway.toml`. (The API file is now `/src/api/railway.api.toml`. See the 2026-12-03 Railway entry.)

A local, uncommitted rewrite that made Dockerfiles expect repo-root context (`COPY src/api/...`, Root `/`) was reverted. It never reached GitHub, so it could not fix the deploy, and it caused the staged Root `/` mismatch.

The API still binds to the host `PORT` env var when it is set, so Railway does not depend on `ASPNETCORE_URLS=http://+:$PORT`.

## 2026-11-29 — Railway Dockerfiles use the repo-root build context (void)

Void. Never pushed. The files on GitHub and the dashboard must match `/src/api` and `/src/web` as in the entry above.

## 2026-11-29 — Mailgun is the production mail provider (SMTP)

The user chose Mailgun. Domain DNS is still being verified in GoDaddy. Until that lands, Railway can use the Mailgun sandbox domain; after verification, switch `From` and the SMTP login to the real domain.

How it plugs in: the existing MailKit SMTP sender. Rejected: adding RestSharp and calling `https://api.mailgun.net/v3/.../messages`. (Reversed on 2026-12-03: Railway blocks SMTP on the cheaper plans, so the API key now selects Mailgun’s HTTP API. SMTP stays the fallback.) The product already treats the provider as SMTP settings only (`Email:Smtp`, `Email:From`, `Email:PublicBaseUrl`). An HTTP client would be a second transport for no gain.

Secrets stay out of the repo. Paste SMTP username and password only into Railway `api` variables. If a key was pasted into chat, rotate it in Mailgun.

Runbook values: [../../deploy/railway.md](../../deploy/railway.md).

## 2026-11-28 — Railway hosts with Docker; Aspire stays local

The user is hosting on Railway. Deploying the repo root with Railpack failed: the root only has `ai/`, `assets/`, `src/`, and `README.md`, so Railpack could not pick a language. That is expected. Aspire’s `apphost.cs` is local orchestration (Postgres, Mailpit, migrations, API, web). It is not a production process.

Production shape on Railway:

- Four services: managed Postgres, a one-shot `migrations` image, the API image, the Next.js web image.
- Each app service sets a Root Directory (`/src/api` or `/src/web`) and uses a Dockerfile. Config as Code files sit beside those Dockerfiles.
- The API connection string env key stays `ConnectionStrings__pipquiz` (Aspire’s resource name). Map Railway’s `DATABASE_URL` into that key. (Corrected on 2026-12-03: Npgsql rejects that URL. Build the key-value string from the `PG*` variables.) Do not rename the Aspire resource for hosting.
- Web talks to the API over Railway private networking via `API_URL`. Mailpit does not ship; Production still requires real SMTP settings.

Rejected: one Railpack service for the whole repo; deploying the Aspire AppHost; baking migrations into the API process for this pass (the existing MigrationService already exits after `MigrateUp`, and Railway can run it as `restartPolicyType = NEVER`).

Runbook: [../../deploy/railway.md](../../deploy/railway.md). Local image check: `docker compose up --build` at the repo root.

## 2026-11-28 — Aspire is 17.0.0

The user asked for the app host to move to Aspire 17 and for the documents and configuration to say 17. Sentences in older entries that give 13.6.4 as the Aspire version are history. The version is 17.0.0.

What changed, with `aspire update --channel stable`: `Aspire.Hosting.PostgreSQL` and `Aspire.Hosting.JavaScript` in `apphost.cs`, `Aspire.Npgsql` in the API project, and a new `sdk.version` in `aspire.config.json`. All four are 17.0.0. NuGet lists no advisory against any of them. That closes the advisory row in [bugs.md](bugs.md).

The lead made the next three choices. Each follows Aspire’s own upgrade guide for 17, read with `aspire docs`.

- `apphost.cs` has no `Aspire.AppHost.Sdk` line. Version 17 marks that SDK obsolete and warns on every build (ASPIRE012). The host is a plain file-based app with `Aspire.Hosting.AppHost` and `Aspire.Hosting.Dotnet` as packages. Rejected: keeping the old SDK at 17.0.0, which works and would have left the project on a model 17 is retiring.
- The API and the migration service are added by path with `AddDotnetProject`, not `AddProject<Projects.…>`, which 17 also marks obsolete. The two `#:project` lines are gone, because they existed only to generate those types. Resource names, references, waits, the health check, and the environment values are unchanged. The API still listens on 5088 from its launch profile. The guide notes that `aspire run --watch` does not yet cover projects added this way. This project does not use it.
- `PublishAot` is off in `apphost.cs`. Without the old SDK, a file-based C# app is set up for Native AOT publishing, which adds the AOT compiler package to a host that only ever runs on a developer machine. That package comes from the installed .NET SDK, and the 10.0.12 one has an advisory of its own. Turning AOT off removes the package. It is not a suppressed warning.

Two lines were removed because 17 no longer needs them: the `AspireUseCliBundle` property, which is now the default, and the `ASPIREJAVASCRIPT001` suppression, since `AddNextJsApp` no longer raises it.

The app host now needs the Aspire CLI at 17. The dashboard and the orchestrator come from the CLI, not from a package.

Not changed: `gretas-game-api` pins the same 13.6.4 packages. It is a separate product and was not touched.

## 2026-11-28 — Email verification is built now, as slice 03b

The user asked for an email verification step after slice 03 and answered two questions.

When. Now, before slice 04, verification only. Password recovery stays on the pre-launch list. This reverses the 2026-11-11 sentence “Email delivery of a verification link is post-MVP.” The first run is now 01, 02, 03, 03b, 04, 05.

What it blocks. A parent who has not confirmed the email can sign in, change the password, and delete the account, and cannot add a child profile. That is the point where a child’s data starts. Rejected by the user: blocking sign-in, and a reminder that blocks nothing. Slice 03b ships the 403 check. Slice 04 attaches it to `POST /api/children`.

No Exchange server and no mailbox is needed. The API sends over SMTP. Locally the Aspire host runs a Mailpit container that catches every message. A public site points the same settings at a mail provider and adds SPF, DKIM, and DMARC records for the sending domain. The provider is not chosen. That is a pre-launch todo, and no code depends on which one it is.

The lead made the rest, before the build:

- The link opens a page with a button, and the button posts the token. A mail scanner that follows the link, or runs the page, does not confirm the address. Otherwise someone could register with another person’s work address and have that company’s scanner confirm it.
- The link’s origin comes from configuration, `Email:PublicBaseUrl`, and never from the request. A link built from the request’s `Host` or `Origin` can be pointed at another site by the caller, and the token would be sent there.
- The token is 32 random bytes. The database holds only its SHA-256. It works once and for 24 hours.
- Confirming does not sign anyone in. The link is not a login. It works in a browser that has no session, so a parent can open it on a phone.
- A new link can be asked for once a minute, and a household holds at most five live links. Someone who registers with another person’s address cannot use this to flood them.
- Registration still succeeds when the mail cannot be sent. The parent is signed in, sees the notice, and can ask again.
- Production refuses to start without the SMTP host, the from address, and the public URL. A site that silently sends nothing would look verified and not be.
- Verification shows control of an inbox. It does not show that the person is a parent. The legal review of consent stays on the pre-launch list.
- Model: Claude Opus 4.7, the same as the other auth slices. The lead reviews it.

Made during the build and the review:

- A resend whose mail cannot be sent answers 503, not 204. The first pass answered 204, and the page told the parent a mail was on the way.
- A link whose mail failed is deleted. Nobody received it, and leaving it would make the parent wait a minute, or count toward the five, for a mail that never came.
- The settings are checked for use, not only for presence. A from address that is not an address, a public URL that is not an http or https URL, or a port out of range stops the app at startup. Each would fail on every send, and a failed send is only a log line. A username with `UseTls` off also stops it, so a password never crosses an unencrypted connection.
- Verify gives the same 400 sentence for an unknown, a used, and an expired token. A token longer than 128 characters is refused without being hashed.
- Confirming twice keeps the first time in `email_verified_at`.
- The mail is sent inside the register request, under a 10-second limit. A mail host that accepts the connection and then says nothing makes register take that long. Measured at 10.06 seconds with the Mailpit container stopped. Rejected for now: a background queue, which is more to build and to watch than this slice needs. It is a todo.
- MailKit is 4.18.2. A 5.0.0 exists; a new major version was not taken for this.
- Mailpit is a plain container in `apphost.cs`, image `axllent/mailpit` tag `v1.34`. Rejected: the community toolkit package for it, which is one more pin to keep in step with Aspire.
- The API project has `InternalsVisibleTo` for the test project, so the 403 check is tested on the check itself and no route exists only for a test.

## 2026-11-28 — Slice 03 parent auth choices

Made while building and reviewing slice 03. Each one is in the code under `pipquiz.com/src`. The lead made them. The user has not confirmed them yet, and the first three are the ones worth a look.

The session is a cookie with no table behind it. `pq_session` is ASP.NET Core cookie authentication: an encrypted ticket that holds the household id and a stamp, and nothing else. The stamp is the first 16 hex characters of the SHA-256 of the stored password hash. Every authenticated request reads the household row and refuses the cookie when the row is gone or the stamp differs. So deleting the account ends every session, and changing the password ends every session except the browser that made the change, which is signed in again. Rejected: a table of auth sessions. Plan section 4 is the schema contract, it has no such table, and its `sessions` table is the play session.

What that choice leaves out: Log out clears the cookie in that browser and does not cancel it on the server. A copy of the cookie taken before the logout keeps working until 14 idle days pass or the password changes. The account page says that a password change logs other browsers out. Cancelling one session from the server needs a schema change and a new entry here.

The caller IP is worked out in the API, and `route.ts` is unchanged. The open todo asked who sets it. Next’s server fills `x-forwarded-for` from the socket only when the request has none (`??=` in `next/dist/server/base-server.js`), so a route handler cannot tell an invented value from a real one, and editing the proxy would not help. The API trusts `X-Forwarded-For` only when its TCP peer is loopback, and takes the rightmost entry, the one the nearest proxy added. From any other peer it ignores the header. This holds once a proxy in front of the Next server appends the real address. With the Next server as the outermost listener, as it is locally, a caller who sends the header chooses the bucket. That was measured and is the open row in [bugs.md](bugs.md).

The rate limit is one bucket of 10 a minute per caller IP, shared by register, login, password change, and account delete. Those are the routes that check or set a password. Logout is not limited, so a parent can always sign out. The limiter runs before the session check, so a limited call is 429 and costs no database read. The 429 body and status are set once for the whole app, so the sentence names no route. Slice 05 adds its own named policy with a second `AddRateLimiter` call and does not set a global limiter.

`Program.cs` gained three lines, not one: `builder.AddPipQuizAuth()`, `app.UsePipQuizAuth()`, and `app.MapAuthEndpoints()`. Auth needs services and middleware as well as routes. The order inside `UsePipQuizAuth` is forwarded headers, rate limiter, authentication, authorization. Later slices still add only their `Map*()` line. They read the household with `HttpContext.HouseholdId()` from `Auth/SessionCookie.cs` and never take a household id from the request.

Route details the contract left open:

- Register answers 201 with no body and `Location: /api/auth/me`.
- A wrong password on `DELETE /api/account` is 401, the same as on the password change, and nothing is deleted.
- On the password change, a new password of the wrong length is 400 before the current one is checked.
- Login gives the same 401 for an unknown email and a wrong password, and verifies against a dummy hash when the email is unknown so the two take about the same time.
- When the hasher reports that a stored hash is in an old format, login stores a fresh hash.
- An email has exactly one `@`, a dot in the domain, no space, and at most 254 characters. It is trimmed and lowercased first. The unique index is the guard against a duplicate: the API inserts and turns the unique violation into 409, with no look-up first.
- A display name allows letters and digits from any script. `José` passes. A curly apostrophe is changed to `'` before the check, because phone keyboards type it.
- `GET /api/auth/me` sends `Cache-Control: no-store`.
- `PATCH /api/account` is not built. It is slice 15’s.

`PasswordHasher<Household>` comes from the ASP.NET Core shared framework. The slice named the `Microsoft.Extensions.Identity.Core` package. The API builds and hashes with no reference to it, so none was added. The auth agent reported that an explicit reference fails the build with NU1510. The lead did not repeat that.

Packages, test project only: `Testcontainers.PostgreSql` 4.17.0, `FluentMigrator.Runner.Postgres` 8.0.1, and `Npgsql` 10.0.3, the last two at the versions the migration service uses. The auth agent reported that 4.4.0 of the first brought an SSH.NET with two vulnerability warnings. The lead did not repeat that either. 4.17.0 restores with no warning. No npm package was added.

Tests. The fixture starts one Postgres 17 container and runs the real FluentMigrator migrations against it, so a broken migration fails the tests. The test host keeps its cookie keys in memory, sets the caller address from a test-only header because the in-memory server has no socket, and can be given a clock the test moves by hand. The production limiter is not loosened for tests. Each test calls from its own address.

Web:

- The browser calls only relative `/api/...` paths on the web origin. `features/auth/session.ts` runs on the Next server, reads the cookie from the request, and asks the API directly. A layout does not run again on every client navigation, so `/account` makes the same check itself. React’s `cache` makes that one API call per request.
- `components/QueryProvider.tsx` is new and shared. The account page seeds its query from the server and reads again through the proxy once, which is how a renewed cookie reaches the browser.
- Login, logout, and delete end with a full page load, through `leaveTo()`. A client-side navigation would keep the layout and the cached data from before the change.
- Forms have `method="post"` and no `action`. A submit before the page is interactive posts back to the page, so a password never goes into a URL.
- A 4xx shows the sentence the API wrote. A 5xx or no answer shows a fixed sentence, because those bodies describe the server.
- The error mark is a “!” in a circle. The two icon fonts have no warning glyph, and `Icon.tsx` is slice 02’s.

The Aspire CLI on this machine is 17.0.0 and the app host pins 13.6.4. They ran together. The pins were not changed. (They were changed later the same day. The app host is 17.0.0. See the Aspire entry above.)

Model: slice 03 ran on Claude Opus 4.7, as the 2026-11-15 table says. The lead reviewed it and fixed what the review found.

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
| Aspire AppHost SDK, `Aspire.Hosting.PostgreSQL`, `Aspire.Hosting.JavaScript`, `Aspire.Npgsql` | 13.6.4 | The target on 2026-11-26. Now 17.0.0, and the AppHost SDK is replaced by two packages. See the 2026-11-28 Aspire entry |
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

Versions to target, noted while reading the reference apps on 2026-11-11: Next 16.3.5, React 19.2.8, MUI 9.4, pnpm 11.18, .NET SDK 10.0.100, Aspire 13.6.4 (17.0.0 since 2026-11-28), PostgreSQL 17. Those numbers are a starting point for PipQuiz’s own projects. They are not a link to the other repos.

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
