# Slice 03b — Email verification

Wave: after slice 03, before slice 04. One agent. Highest care: this is part of the trust boundary.

Read plan.md sections 4, 5, and 9, and the two 2026-11-28 entries in decisions.md. Read the slice 03 code in `PipQuiz.Api/Auth/` and `web/src/features/auth/` before changing it.

## Outcome

Registering sends the parent one email with a link. Opening the link and pressing the button confirms the address. Until then the parent can sign in and manage the account, and a route can refuse them with 403. Slice 04 puts that check on adding a child.

## Write paths

- `pipquiz.com/src/api/src/PipQuiz.Api/Email/**` (new)
- `pipquiz.com/src/api/src/PipQuiz.Api/Auth/**`
- `pipquiz.com/src/api/src/PipQuiz.Migrations/*EmailVerification*`
- `pipquiz.com/src/api/tests/**`
- `pipquiz.com/src/api/src/PipQuiz.Api/PipQuiz.Api.csproj` for the MailKit reference
- `pipquiz.com/src/api/src/PipQuiz.Api/appsettings*.json` for the `Email` section
- `pipquiz.com/src/apphost.cs` for the Mailpit container and the API’s mail settings
- `pipquiz.com/src/web/src/features/auth/**`
- `pipquiz.com/src/web/src/app/verify/**` (new)
- No new line in `Program.cs`. `AddPipQuizAuth()` and `MapAuthEndpoints()` already exist and take the additions.

## Do not

- Add password recovery, email change, or a child table
- Sign the parent in from the link
- Build the link from the request’s `Host`, `Origin`, or a forwarded header
- Store the token itself, or write it to a log outside Development
- Add an npm package, or a tracking pixel or link wrapper to the message

## Build

1. Migration. `households.email_verified_at timestamptz` nullable. Table `email_verifications` as in plan.md section 4, with `ON DELETE CASCADE` to `households` and an index on `household_id`.
2. `Email/IEmailSender` with one method that sends a message with a recipient, a subject, a plain-text body, and an HTML body. `Email/SmtpEmailSender` uses MailKit 4.18.2, a 10-second timeout, and the `Email` settings: `Smtp:Host`, `Smtp:Port`, `Smtp:Username`, `Smtp:Password`, `Smtp:UseTls`, `From`, `PublicBaseUrl`. When `Smtp:Host` is empty in Development, a second sender writes the message to the log, so the API runs alone. In any other environment an empty `Smtp:Host`, `From`, or `PublicBaseUrl` stops the app at startup.
3. Token. 32 random bytes from `RandomNumberGenerator`, base64url. Store the SHA-256 as hex. `expires_at` is 24 hours after `created_at`. Both come from the injected `TimeProvider`.
4. `POST /api/auth/register` creates the token and sends the mail after the insert. A failed send is logged without the token, that token is deleted, and the answer is still 201.
5. `GET /api/auth/me` adds `emailVerified`.
6. `POST /api/auth/verify` with `{ token }`. No session needed, and it sets no cookie. A live token sets `email_verified_at` and deletes every token for that household, in one transaction: 204. An unknown, used, or expired token is 400 with one sentence that tells the parent to log in and send a new link. It draws on the auth rate limit.
7. `POST /api/auth/verify/resend`. Session required. Already verified: 204 and no mail. A token made less than 60 seconds ago, or five live tokens: 429 with `Retry-After`. Otherwise a new token and a new mail: 204. If the mail cannot be sent, delete that token and answer 503. Older live tokens keep working. It draws on the auth rate limit too.
8. `RequireVerifiedEmail()` for a route builder. The cookie check already reads the household row on every request. Keep that row on the request so this check costs no second query. An unverified parent gets 403 problem details: “Confirm your email first.” No route uses it in this slice.
9. The message. Subject “Confirm your email for PipQuiz”. It greets the parent by display name, gives the link `{PublicBaseUrl}/verify?token=…`, says it works for 24 hours, and says to ignore it if they did not sign up. Plain text and a simple HTML part. HTML-encode the name.
10. Aspire. `apphost.cs` adds a Mailpit container (`axllent/mailpit`, tag `v1.34`), its web page as an http endpoint and SMTP as a second endpoint, and gives the API `Email__Smtp__Host`, `Email__Smtp__Port`, `Email__From`, and `Email__PublicBaseUrl` from the web endpoint.
11. Web. `Parent` gains `emailVerified`. `AccountSecurity` shows a notice under the greeting while it is false: the address the link went to, that a child cannot be added until it is confirmed, and a “Send it again” button with its result as text. `/verify` works signed in or signed out, inside `Shell`. It shows a “Confirm my email” button that posts the token. After 204 it says the email is confirmed and links to `/account`. After 400 it shows the API’s sentence. With no token it shows the same failure and no button. The page sends no referrer, is not indexed, and takes the token out of the address bar after the post.
12. Tests, on the Postgres container, with a sender that records messages in place of SMTP:
    - register sends one message to the registered address, the link starts with the configured base URL, and `me.emailVerified` is false
    - the database holds a hash and not the token
    - the link’s origin does not change when the register request carries another `Host`, `Origin`, or `X-Forwarded-Host`
    - verify with the token is 204 with no session and sets no cookie; `me.emailVerified` is then true; the same token again is 400
    - an unknown token is 400; a token 25 hours old is 400 and the household stays unverified
    - household A’s token confirms A and leaves B unconfirmed
    - resend with no session is 401; inside 60 seconds is 429; after 60 seconds sends a second message whose token works; the sixth live token is 429; when verified it is 204 with no message
    - a sender that throws still gives 201, and the row exists unverified
    - deleting the account deletes its tokens
    - the verified-email check answers 403 for an unverified parent and lets a verified one through
    - a Production host with no mail settings fails to start
13. Run it. `aspire run`, register in the browser through the Next origin, read the message from Mailpit, open the link, press the button, and see the notice gone after a reload. Record which servers.

## Acceptance

- The contract rows for verify and resend match plan.md.
- A message reaches Mailpit under Aspire, and its link confirms the address.
- `dotnet test` and `pnpm typecheck` pass. The slice 03 tests still pass.

## Stop if

The only way to build the link is from the request, or the token would have to be stored as it is sent.
