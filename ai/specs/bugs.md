# PipQuiz — bugs

Product code starts with slice 01 on 2026-11-26.

## Open

### Confirmation links use `https://pipquiz.com` and that host 404s

Found on 2026-12-03. The user opened a live confirmation link and got 404. Checked with curl the same day.

`https://www.pipquiz.com/verify` is 200 and is the Next.js app (`server: railway-hikari`). `https://pipquiz.com/` is a 301 to `https://www.pipquiz.com`. `https://pipquiz.com/verify` is a 404 from a different host (`Server: ip-10-123-124-143.ec2.internal`, body “HTTP Status: 404 (not found)”). Login, register, contact, and account on the apex host 404 the same way. The request never reaches the app.

The mailed link is `{Email:PublicBaseUrl}/verify?token=…`. Production has that base set to `https://pipquiz.com`, which the runbook used to recommend. The token itself is fine. The same path on `www` opens the confirm page.

Fix: set `Email__PublicBaseUrl` on the Railway `api` service to `https://www.pipquiz.com`, then use “Send it again”. Also make the apex host redirect every path to `www`, so an old link still works. The runbook now says `www`.

### On Railway every visitor shares one rate-limit bucket

Found on 2026-12-03 by the lead, reading the Railway setup after the deploy. Not measured on the live site.

The API trusts `X-Forwarded-For` only when its TCP peer is loopback. On Railway the web service calls the API over the private network, so the API’s peer is the web container. The header is ignored, and the limiter keys every request on that one address. The auth bucket allows 10 calls a minute, shared by register, login, password change, account delete, email verify, resend, and the contact form. Across the whole site, the eleventh of those calls in a minute is 429 for everyone.

The fix is a decision about which proxy addresses to trust on Railway’s private network, or a different key. The rule that the header is not trusted from the public internet must hold. To confirm the bug, make eleven failed logins in a minute on the live site, then try one more from another network.

### Each API deploy on Railway signs every parent out

Found on 2026-12-03 by the lead. Not measured on the live site.

The session cookie is encrypted with ASP.NET Core Data Protection keys. Nothing configures where they are kept, so the API keeps them in the container’s file system, which a redeploy replaces. After a deploy, every existing `pq_session` cookie fails to decrypt and the parent is asked to log in again. Two API replicas would refuse each other’s cookies. No data is lost. Email verification is unaffected, because its tokens are in the database.

The fix is to keep the keys in a place that survives a deploy and is shared, such as the Postgres database or a Railway volume, and to protect them at rest. To confirm the bug, log in on the live site, redeploy the API, and reload `/account`.

### The auth rate limit can be skipped when nothing sits in front of the Next server

Found on 2026-11-28 in the slice 03 review. Twelve wrong logins in a row through the web origin gave ten 401s and then 429 twice. The same twelve, each sent with a different invented `X-Forwarded-For`, gave twelve 401s.

The API trusts that header only from a loopback peer and takes the rightmost entry. Locally the Next server is the outermost listener. Its server code fills the header from the socket only when the request has none, so a value the caller sends is kept and relayed, and the API counts each invented address as a new caller. A route handler has no access to the socket, so the proxy in `route.ts` cannot correct it.

It does not affect the local demo. It matters on a public site, where it removes the limit on password guessing. It closes when a proxy in front of the Next server appends the real caller address, and the twelve-login check is run again through that proxy. The two deployment todos are in [todos.md](todos.md).

On Railway (2026-12-03) the API ignores the header altogether, because its peer is the web container. So this bypass does not happen there. The shared bucket above happens instead. Whatever fixes that one must not reopen this one.

### The logo file has an opaque background

Found on 2026-11-26 during the slice 01 review. `assets/pipquiz-main.png` has an alpha channel, and every pixel in it is fully opaque. The background is off-white `#FDFDFD`. The art also touches the top edge of the file. On the white scaffold page it shows as a faint box. On the cream page `#F6F3E6` in slice 02 it will show as a pale rectangle behind the hero logo. `assets/pipquiz-pq.png` is transparent and is fine.

The file is not changed. The user chose on 2026-11-26 to keep it and set the logo on a white surface. Slice 02 does that: the header row is white, and the hero logo sits on a white panel. A browser check at 1280 and 390 shows no box. The row stays open because any later screen that puts the logo on cream or on a color will show the box again. It closes if a transparent export replaces the asset.

## Closed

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
