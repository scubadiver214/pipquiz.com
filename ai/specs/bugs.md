# PipQuiz — bugs

Product code starts with slice 01 on 2026-11-26.

## Open

### Production still needs migration 202612240000 before Hint me narration plays for older profiles

Found on 2026-12-23. Local Aspire can apply the migration. Production Hint me stays silent, with “Pip narration is off for this player,” until the Railway migrations service runs `202612240000`. This row closes after that deploy and a production Hint me check.

### The apex host still 404s every path except `/`

Found on 2026-12-03. Checked again with curl on 2026-12-14.

`https://www.pipquiz.com/verify` is 200 (`server: railway-hikari`). `https://pipquiz.com/` is a 301 to `https://www.pipquiz.com`. `https://pipquiz.com/verify` is still a 404 from a different host (`Server: ip-10-123-124-91.ec2.internal`). The request never reaches this app, so the redirect in `proxy.ts` does not run.

New mail no longer uses that host. `NormalizePublicBaseUrl` rewrites `https://pipquiz.com` to `https://www.pipquiz.com` before a link is built. This row closes when the apex DNS record points at the web service, or the forwarder sends every path to `www`.

## Closed

### Hint me said Pip narration was off for profiles that still had the old muted defaults

Found on 2026-12-23 by the user, on production. Closed locally the same day.

Hint me narration requires the child’s Sound, Pip Sound, and Pip Narration. New profiles start with those on. Older rows kept the previous false defaults, so a profile whose Account page said Sound on still opened a silent lesson. Local Heide reproduced that: `sound_on` true, Pip `sound` and `narration` false. Migration `202612240000` turns the three switches on for existing rows. After it ran locally, Heide’s Story Dock Hint me loaded `/speak/story-hints-85146da6cb22.mp3`, showed Mute, and did not show the narration-off line. Parents can still mute the switches in Account.

### Play screens left a tall empty band around the level crumb

Found on 2026-12-23 by the user, on Story Dock Level 1. Closed the same day.

The shared play wrapper and card used large `clamp()` margins, and the crumb link used the 64px touch height. On a 1010px-wide Story Dock screen that left 40px above the crumb and 71px between the crumb and the card. Those gaps are now 8px. Checked in the browser on Story Dock, Pirate Math, and Focus Find, and at 390px on Story Dock.

### A parent session could change the password or delete the household without the password

Found on 2026-12-14 in review. Closed on 2026-12-16.

Login stays in parent mode for 14 days, and Account was one click away. Password change succeeded with only a new password. Delete succeeded after typing DELETE, which the form printed. Both routes now require the parent password. A missing or wrong password is 401 and leaves the account as it was. Checked in `AccountTests` and `ParentModeTests`.

### The classic Account link slid out of the header column

Found on 2026-12-16 in review. Closed the same day.

The signed-in Account link added a left offset of half the space beside the content column. It now stays in the same row as the other header links.

### Confirmation links were built on `https://pipquiz.com`

Found on 2026-12-03. Closed on 2026-12-14.

`Email:PublicBaseUrl` of `https://pipquiz.com` or `https://PIPQUIZ.com/` is rewritten to `https://www.pipquiz.com` when mail settings load. A request that does reach this app with that host is a 308 to the same path on `www`. Checked by `An_apex_public_base_url_is_rewritten_to_www` and `src/server/apexHost.test.ts`. The live forwarder in the open row above is a different host.

### On Railway every visitor shares one rate-limit bucket

Found on 2026-12-03. Closed on 2026-12-14.

The web process replaces `X-Forwarded-For` before the app reads it. A direct connection uses the socket address, so a caller cannot invent a bucket. A private-network peer, which is what the Railway edge looks like to the web container, uses `X-Real-IP` because that edge overwrites it. The API trusts that header from loopback and from private networks, one hop, and still ignores it from a public peer.

Checked: a public peer with a rotating header is limited (`203.0.113.3`), and a private peer (`10.8.8.8`) is limited on the rightmost entry. `clientIp.test.ts` covers the header choice. Not measured on the live site.

### Verify browser sessions across a Railway redeploy

Found on 2026-12-03. Closed on 2026-12-14.

Production stores the key ring in PostgreSQL and does not start unless `DataProtection:CertificatePem` contains a certificate and its private key. `Production_does_not_start_without_a_data_protection_certificate` throws. `A_new_production_host_accepts_the_previous_hosts_cookie_with_shared_encrypted_keys` still passes: a second host with the same database and certificate accepts the cookie, and the stored XML contains `encryptedSecret`. A click-through on the live site after a redeploy is still a launch check in [todos.md](todos.md).

### The auth rate limit can be skipped when nothing sits in front of the Next server

Found on 2026-11-28. Closed on 2026-12-14, together with the shared bucket above.

`installClientIp` runs at server startup and overwrites `X-Forwarded-For` on each Node request. A loopback peer keeps the socket address and drops a caller-supplied `X-Real-IP`. The same twelve logins with a different invented header no longer become twelve buckets. Checked in `clientIp.test.ts` with a local server.

### The logo file has an opaque background

Found on 2026-11-26. Closed on 2026-12-14.

The canvas of `assets/pipquiz-main.png`, and the same file at `src/web/public/brand/pipquiz-main.png`, is transparent. The corner pixel’s alpha is 0. The sticker outline, letters, and pencil stay. This reverses the 2026-11-26 choice to keep the opaque file.

### The home page always said Log in

Found on 2026-12-06 by the user. Closed the same day.

The marketing layout rendered the shell with no session check, so `/` and `/contact` said “Log in” after a parent had signed in. The layout now reads the session. A live session shows “Account”. No cookie, or a cookie the API rejects, shows “Log in”. Checked in the browser both ways. The throwaway account used for the check was deleted.

### Slice 04 defects found in review

Found and closed on 2026-12-03. The auth agent reported 95 API tests passing.

- The test for eight children added at once passed with the household lock removed. The requests reached the database a few milliseconds apart and never overlapped. The test now makes them overlap: it holds a lock that stops each add between its count and its insert, and waits until all eight are blocked. Without the household lock, eight are created. With it, one.
- The add form created the child and then sent a second request for calm mode and sound. If the second failed, the parent saw an error and the child existed anyway. The add form now sends one request, and the switches are on Edit.
- With no children, the card said “No one is playing. Pick a child below.” over an empty list. The line now shows only when there are children.
- An unconfirmed parent with no children saw the confirm-your-email sentence twice in the card. It shows once.

### The Aspire packages the app host pinned had a high-severity advisory

Found on 2026-11-28 while compiling `apphost.cs` for slice 03b. Closed the same day, when the user asked for Aspire 17.

`dotnet build apphost.cs` printed NU1903 for `Aspire.Hosting` 13.6.4 and `Aspire.Hosting.AppHost` 13.6.4: a known high-severity vulnerability, [GHSA-f7vh-h5g3-7jrh](https://github.com/advisories/GHSA-f7vh-h5g3-7jrh). The pin was from slice 01. `aspire run` does not print the warning, which is why it went unseen. The lead did not read the advisory, so what it allowed is not recorded here.

Fixed by moving every Aspire package to 17.0.0, which NuGet lists with no advisory. `dotnet build apphost.cs` now prints no warning. The entry is in [decisions.md](decisions.md), and the run is under phase 1 in [phases.md](phases.md).

### Slice 03b defects found in review

Found and closed on 2026-11-28. The auth agent reported 53 tests passing.

- A resend whose mail failed still answered 204, and the page said “A new confirmation email is on the way.” It answers 503 with a sentence. Checked with the Mailpit container stopped.
- The link from a failed send stayed in the table. It then made the parent wait a minute for a mail that never came. It is deleted.
- The startup check only looked for empty settings. A from address that is not an address passed, and would then have failed on every send with nothing but a log line. The check now tries the settings: the address, the URL, the port, and no login without TLS.
- Which sender to use was decided from configuration read while services were being registered. It is decided from the final settings when the sender is first used.
- The test for Production settings removed all three at once, so a check that looked at one would have passed it. It is seven cases, one broken setting each. Nothing tested one token sent many times at once; eight callers now get one 204 and seven 400s. Nothing tested that confirming with a newer link ends an older one.
- The stored-hash test checked for 64 hex characters. It compares with the SHA-256 of the token.
- A comment said the transaction was repeatable read. It is read committed, which is enough, and the comment says why.
- The `/verify` card was a copy of the login card with a larger heading. It uses the same card. A dead link left the button on screen; it shows the sentence and a link to the account.

The suite is 64 tests. Six breaks made on purpose each fail at least one.

### Two auth tests passed without testing what their names said

Found and closed on 2026-11-28 in the slice 03 review. The auth agent reported 28 tests passing.

“After household A is deleted, A’s old cookie is 401” never sent the old cookie. The test client drops a cookie when the response clears it, so the next call carried none and was 401 for that reason. “The rightmost `X-Forwarded-For` entry is the bucket” only ever sent one entry. Nothing tested the 14-day sliding expiry.

Fixed in the test project. The deleted-account test keeps a copy of the cookie and replays it. The forwarded-header test changes the left entry on every request and holds the right one. A new test moves a clock by hand: the session renews on day 8, the first cookie is dead on day 15, and the renewed one is dead on day 23. Checked by breaking the code on purpose. With the cookie check turned off, two tests fail. With the header trusted from any peer, one fails. The first try at that still left the deleted-account test passing, because `/api/auth/me` has its own row check, so the test now also requires the 401 to clear the cookie, which only the shared check does. The suite is 37 tests.

### Slice 03 API defects found in review

Found and closed on 2026-11-28.

- Register answered with `Location: /api/households/{id}`, a route that does not exist. It is `/api/auth/me`.
- The email check accepted `a@b@example.com` and an address with a space in it. It now requires exactly one `@` and no space. The web form has the same rule.
- The 429 sentence said “sign-in attempts”, and that handler is shared by every limit the app will have. It names no route now.
- The cookie carried the email. It carries the household id and the stamp.
- The sign-in set the cookie’s expiry from the system clock while the cookie handler used its own. The handler sets it.

### Slice 03 web defects found in review

Found and closed on 2026-11-28.

- A login that failed because the network was down said “The email or password did not match.” No answer now says the site could not be reached, and a 5xx says something went wrong on our side.
- The forms had `action` set to the API route. A submit before the page was interactive would have posted a form body to the API and left the parent on a raw error page. The forms post back to their own page. Checked with `curl`: 200 and the login page.
- The error box showed a check mark. It shows a “!”.
- The layout and the page each asked the API who the parent is. `getParent` is wrapped in React’s `cache`, which shares one call within a request. The call count was not measured.
- “Create your account” wrapped onto two lines in its card. The heading is smaller. Seen on one line at 390. Not looked at again at desktop width.

### The hero cloud covered Start playing and How it works

Found and closed on 2026-11-27. The cloud band is 96px and its lobes reach the top of that band. Hero padding below the buttons was 64px on small screens and 80px from the `md` breakpoint, and the wave was painted above the buttons, so the white lobes cut through both controls.

Fixed in `Hero.tsx` and `CloudWave.tsx`. The wave is 72px, its lobes stay near the top of that band, and the hero padding below the buttons is 88px, so the buttons clear the wave by a short gap. The wave paints behind the hero content. Checked in the browser at 1280 (17px from the button bottoms to the top of the wave, buttons fully clear, no horizontal scroll) and at 390 (scroll width 390).

### The home page was 35px too wide on a phone

Found and closed on 2026-11-26 in the slice 02 review. At 390px in phone emulation the page’s scroll width was 425. The hero art entered with a fade-in-right that starts 40px to the right, which is past the page edge on a narrow screen, and the page kept that width after the animation ended. No element was past the edge once it settled, and a forced relayout brought the width back to 390. The design agent saw the same 35px, put it down to the Next dev overlay, and reported the production build as clean. The lead measured it on the production build.

Fixed in `theme.ts`: the class rises from below under 1200px and slides from the right only at 1200px and wider. Checked at ten widths from 320 to 1600, at load and settled. See [decisions.md](decisions.md).

### The migration runner never ran, and the failure was hidden

Found and closed on 2026-11-26 in the slice 01 review. Three faults sat on top of each other. The migration service did not reference Npgsql, so FluentMigrator could not load the driver and `MigrateUp` threw. The worker stopped the host in a `finally` and exited 0, so Aspire showed `Finished` and started the API anyway. With the driver loading, FluentMigrator then threw “No migrations found” for the empty assembly. The scaffold agent reported the migration as clean from the resource state and did not read the log.

Fixed: the Npgsql reference, an exit code of 1 on failure, and the empty baseline migration. Checked by reading `VersionInfo` in the database and by running the service against an unreachable database. See [decisions.md](decisions.md).

### The lockfile could not be installed

Found and closed on 2026-11-26. `pnpm install` failed with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` for `@types/node` 26.6.11. The scaffold agent had deleted the exemption file pnpm wrote and reported the install as passing. Fixed by pinning 26.6.6 and rebuilding the lockfile. `pnpm install --frozen-lockfile` exits 0.

### The scaffold page squashed the logo

Found and closed on 2026-11-26. `page.tsx` set 560 by 280 for a 2048 by 682 image. It is 560 by 186.

### The proxy sent on headers that no longer matched the body

Found and closed on 2026-11-26. `route.ts` copied the upstream `content-encoding` and `content-length` after `fetch` had decoded the body, and passed hop-by-hop headers through. The API does not compress yet, so nothing had broken. It also had an `/api/health` alias that the contract does not ask for, and no answer for an API that is down. Fixed, with tests in `route.test.ts`.

### decisions.md still gave agents a second product

Closed on 2026-11-15 before any code. The merge entry rejected a 24-star studio, badges, and the Kidza fonts, while newer entries required all three. The 2026-11-11 entry still said 30 stars and `comps/kidza`. Those sentences are marked void. The newest decision is the one agents follow.

### The two plans described different products

Closed on 2026-11-15 by the merge in [decisions.md](decisions.md). The earlier kit was merged and removed. `plan.md` is the contract. Kidza is at `assets/kidza`, not `comps/kidza`.

### Kit described the wrong reference sites

The earlier kit said Kidza was not in the workspace and treated Nimora as an online game brand. Noted on 2026-11-11. The kit folder is gone. The island and unicorn warning lives in [plan.md](plan.md) section 1 (`assets/example1.png` and `assets/unicorn.png` stay out of `web/public`).
