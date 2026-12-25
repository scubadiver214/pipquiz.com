# Threaded support implementation plan

Status: planning only · 25 December 2026. No code, infrastructure, provider settings, or historical messages were changed. Estimates are engineering days, excluding provider approval and product decisions.

## 1. Discovery: verified versus unknown

- `src/web/src/app/(marketing)/contact/page.tsx` renders `src/web/src/features/contact/ContactForm.tsx`, including the existing design-feedback variant. It posts name, email, message and optional copy to `/api/contact`. The Next proxy is `src/web/src/app/api/[...path]/route.ts`.
- `src/api/src/PipQuiz.Api/Contact/ContactEndpoints.cs` validates input, rate-limits, builds encoded text/HTML and synchronously calls `IEmailSender`; failure returns 503. It sends to `support@mg.pipquiz.com` with the supplied address as Reply-To. `deploy/railway.md` documents a Mailgun route forwarding this address to Gmail. No thread is stored by that endpoint. Keep this public path, including recovery and design feedback, separate from private history.
- `Email/EmailServiceCollectionExtensions.cs` selects Mailgun HTTP when configured, otherwise SMTP or development logging; `Email/MailgunEmailSender.cs` sends via Mailgun HTTP API. Configuration and live provider capabilities/prices are not verified. `Reports/WeeklyMail.cs` is an existing PostgreSQL-backed worker using `FOR UPDATE SKIP LOCKED`, bounded retry and an `unknown` outcome rather than automatically duplicating uncertain sends; it is a pattern, not a generic outbox.
- `Auth/SessionCookie.cs` uses a 14-day household cookie, child claim and `RequireParent`; `Auth/AuthEndpoints.cs` supplies verified-email enforcement. `HintFeedback/FeedbackEndpoints.cs` uses verified parent plus `Admin:Emails` allowlist for restricted review, not a general staff role system. A dedicated support authorization policy is needed; do not assume an existing RBAC system. Household identity currently represents the parent account; verify multi-parent requirements before generalizing per-user state.
- Npgsql/Dapper and timestamped FluentMigrator migrations are used, e.g. `src/api/src/PipQuiz.Migrations/202612130200_Reports.cs`; migration service runs separately. `Program.cs` registers endpoints. `src/web/src/components/Shell.tsx`, `src/web/src/app/(app)/account/page.tsx`, and footer links are navigation touchpoints. Existing tests include `src/api/tests/PipQuiz.Api.Tests/Contact/ContactTests.cs`, `Children/ChildrenAuthTests.cs`, `Auth/RequireVerifiedEmailTests.cs`, and proxy tests. No live-update infrastructure was established by this inspection; use polling unless implementation discovers an existing suitable channel.
- Historical contact emails are outside the application database as far as this flow shows. Gmail/Mailgun retention, export access, ownership mapping and consent are unverified. Do not backfill in release one; evaluate import as a separate approved, auditable project. Do not claim an existing mailbox history is complete.

## 2. Product and lifecycle

One conversation model, with type `question | ticket | bug | feature | other` and independent topic (login, games, progress, billing if offered, other). Staff can change type without changing ID, reference or history. Use a server-allocated unique human reference (e.g. PQ-10482), never as authorization. Parent sees Active, Archive and New conversation; show the initial form only on first contact or explicit New. Verified account name/email are server-derived, subject and first message are submitted once, and a successful idempotent transaction returns the new stable URL.

Status alone determines membership: `awaiting_support`, `in_progress`, `awaiting_parent` are Active; `resolved` is Archive. Start/parent reply -> awaiting support; investigation -> in progress; staff public answer -> awaiting parent; resolve -> resolved; reopen -> awaiting support; authorized public reply to resolved -> reopen then sender's normal reply state. Staff send-and-resolve appends answer and resolution in one transaction. Notes, automated mail, receipts, duplicate events and bounces never change status. No permanent closure. Each transition retains actor and timestamp. A canceled reopen draft changes nothing; successful reopen-and-reply is one transaction. Resolve confirmation reads “Conversation resolved and moved to Archive” with View conversation, while current detail stays visible.

```mermaid
stateDiagram-v2
  [*] --> AwaitingSupport: new / parent reply / reopen
  AwaitingSupport --> InProgress: staff investigates
  InProgress --> AwaitingParent: staff replies
  AwaitingSupport --> AwaitingParent: staff replies
  AwaitingParent --> AwaitingSupport: parent replies
  AwaitingSupport --> Resolved: resolve
  InProgress --> Resolved: resolve / send and resolve
  AwaitingParent --> Resolved: resolve / send and resolve
  Resolved --> AwaitingSupport: reopen / parent reply
  Resolved --> AwaitingParent: authorized staff reply
```

## 3. Data and transaction design

Add a uniquely timestamped migration under `src/api/src/PipQuiz.Migrations/` after checking the latest migration at implementation time. Proposed tables:

- `support_conversations`: UUID PK, unique monotonic reference, household FK, subject, type, topic, status with CHECK, assigned staff identity nullable, created/updated/resolved timestamps, resolver, version bigint. Resolution fields describe the latest resolution only; events preserve prior ones. Index `(household_id,status,last_activity_at DESC,id)` and `(household_id,status,resolved_at DESC,id)`, plus reference unique; staff queue indexes by status/assignee/activity. Search uses bounded case-insensitive subject/reference indexes as appropriate after query-plan measurement.
- `support_messages`: UUID, conversation FK, monotonic per-conversation sequence allocated under row lock, actor kind and authenticated identity, plain-text body, created time, client idempotency key, public-only. Unique `(conversation_id,sequence)` and `(conversation_id,actor_id,idempotency_key)`; reject reuse with a different request hash. Plain text rendered as text, not raw HTML.
- `support_events`: conversation, sequence from the same ordering stream, event kind, actor, timestamp and limited metadata; unique `(conversation_id,sequence)`. Messages/events require a shared sequence allocator on the locked conversation, so chronological ordering is `(sequence)` rather than unreliable timestamps. Public lifecycle events are explicitly projected; internal events never leak.
- `support_read_positions`: conversation and household/user principal, last visible public sequence, updated; unique principal/conversation. Counts compare the latest eligible staff public sequence with read position across both statuses. Do not advance on list/notification fetch; update to a visible sequence explicitly, capped to current public sequence. Staff replies, including final resolution answers, increment unread; parents' own messages and internal events do not. Same-account devices share position.
- `support_notes`: separate staff-only body and actor, timestamp; never join into parent responses, previews, search, notifications or mail. `support_inbound`: provider + provider event/message ID unique, routing token reference, classification, processing state and minimal metadata; encrypted/raw quarantine only if explicitly approved with retention. `support_routes`: random high-entropy opaque per-thread token stored as a digest, revocation/version metadata. `support_outbox`: immutable operation ID, message/conversation, recipient, template, state, attempts, due, provider ID, last sanitized error and timestamps, unique logical notification key. `support_requests`: actor/key/request hash/result for idempotency (including creation); expire only after a documented retry window.
- FK and deletion policy must be explicit. Default proposed retention is an owner-approved configurable period after resolution, with deletion/anonymization integrated into account deletion and a minimal non-content audit record where law requires; do not deploy until privacy/legal owner approves exact periods. Ensure backups and provider retention are included. No attachments in first release; future private storage requires authorization on every file request, malware scanning, type/size limits and deletion propagation.

For create/reply/resolve: authorize, lock conversation `FOR UPDATE`, check expected version, validate idempotency, append message/event, update status/version/last activity and insert outbox within one DB transaction. Commit before delivery. A stale resolve gets 409 with current version; it cannot hide a newer reply. Two replies serialize; duplicate request returns its original result; hash mismatch returns 409. Unique inbound identity is recorded before applying a transition in the same transaction; replay has no effects. A late inbound and resolve serialize on the same lock: if reply commits first a stale resolve fails; if resolve commits first a valid public reply reopens. Record receipt time and provider event time separately; never reorder committed history based on an untrusted email timestamp.

## 4. API, authorization and navigation

Add `src/api/src/PipQuiz.Api/Support/` endpoints, store, policy, outbox worker and inbound handler, registered in `Program.cs`. Parent group `/api/support/conversations` requires `RequireParent()` and `RequireVerifiedEmail()` and scopes *every* query, update, count, read position and future file to `http.HouseholdId()`. Foreign IDs return 404; child mode is forbidden. Staff `/api/admin/support` uses a dedicated verified-parent support allowlist/policy initially, separately configured from `Admin:Emails`, with explicit audit of changes and least privilege; deny by default. Never trust client household, actor, email, status or role. Apply private/no-store headers, anti-CSRF/origin checks consistent with existing cookie architecture, input length/rate limits, safe text rendering and non-content logs.

- `GET /api/support/conversations?tab=active|archive&q=&type=&from=&to=&unread=&cursor=`: bounded keyset page; Active `(last_activity_at,id)` descending, Archive `(resolved_at,id)` descending; stable tie-breaker and opaque validated cursor. Lists return subject, type, reference, last public preview, status, unread and activity; archive also resolution date. Filters remain within tab.
- `POST /api/support/conversations` with `Idempotency-Key`, `{type,topic,subject,message}` -> 201 `{id,reference,version,url}`; repeat returns same result. 400 validation, 401/403 auth, 409 conflicting key, 429 rate limit. No client email accepted.
- `GET /api/support/conversations/{id}?before=` returns authorized public timeline, status/version and paginated stable sequence; `POST /{id}/messages` accepts `{body,expectedVersion}` and key; `POST /{id}/resolve` and `/reopen-reply` accept version, latter also body/key. `POST /{id}/read` accepts last visible sequence. `GET /api/support/unread-count` counts conversations, not messages, across both tabs.
- Staff list/detail supports equivalent filtering plus assignment; commands for assignment, type/topic, investigation, public reply, atomic send-and-resolve, resolve/reopen, separate notes and delivery diagnostics. Mutations require version/idempotency as appropriate and are audited. Diagnostics expose sanitized provider metadata, not secrets or hidden bodies. Conflict UI reloads without discarding drafts.
- Parent route `/contact` remains public entry: signed-out/unverified/child sees appropriate public form or parent gate without private data; authenticated verified parent gets inbox. Stable `/account/support/{id}` deep link preserves a validated local return URL through login and parent-mode reauthentication; never redirect to an arbitrary external URL. A generic notification contains no child details or message preview. Poll count and visible list while focused, e.g. 30–60 seconds with visibility/backoff, refresh on focus and after mutation; validate load and refine interval. No new WebSocket service for v1. Account menu and tab badges use same server count.

## 5. Screens and behavior

```text
First contact:  Contact Support
What do you need help with? [Question v]   Topic [Games v]
Subject [____________________________]
Message [____________________________]
        [____________________________]  [Start conversation]

Inbox:  Contact Support   [Active 2] [Archive 1] [New conversation]
Search [subject or reference] [Type] [Date] [Unread]
PQ-10482  Pirate Math progress   Ticket  Awaiting parent  • unread
Latest public preview ...                    Today
                         | Pirate Math progress  PQ-10482
                         | You · timestamp: original message
                         | PipQuiz Support · timestamp: answer
                         | [Write a reply................] [Send] [Mark resolved]

Empty Active: You're all caught up. [View archive] [New conversation]
Archive: [Active] [Archive 1] [New conversation]
PQ-10482  Pirate Math progress  Resolved  Dec 18  • unread
                         | Full public history, resolution events and date
                         | [Reopen and reply................] [Send reply]
```

Desktop list/detail, mobile list -> detail -> back restores filter, cursor and scroll (URL plus session state); maintain keyboard focus and accessible labeled controls, non-color status/unread cues and live announcements. Keep filters available in both tabs and archive reachable even when empty. Drafts keyed by account and thread in session/local storage with clear-on-success, expiry and account-switch/logout cleanup; warn shared-device users and never mix accounts. Scroll once to first unread after explicit open, respecting reduced motion and never pulling a reader away on polling; preserve scroll during subsequent updates. Pending/failure/unknown states offer safe retry using the same idempotency key and preserve the draft. Test both Classic and Nori navigation.

## 6. Email round trip and operations

```mermaid
sequenceDiagram
  participant P as Parent UI
  participant A as API + Postgres
  participant W as Outbox worker
  participant M as Mailgun route
  participant S as Support mailbox
  P->>A: create/reply + idempotency key
  A->>A: transaction: message, event, status, outbox
  A-->>P: committed thread
  W->>A: claim due job (SKIP LOCKED)
  W->>M: send notification with opaque Reply-To
  M->>S: forward to support mailbox
  S->>M: reply to thread-specific address
  M->>A: authenticated inbound webhook
  A->>A: verify, deduplicate, authorize sender, lock and append
  A-->>P: polling discovers public reply / unread
```

Evaluate Mailgun routes/inbound forwarding and webhook verification against the *actual account, region, plan and current official documentation* before committing. Current repository verifies outbound only, not inbound. Configure a dedicated inbound subdomain/MX and narrow catch-all route to HTTPS webhook without breaking existing `support@mg.pipquiz.com` forwarding; provision DNS, TLS, provider signing key, replay/timestamp validation, endpoint size limits, allowed staff senders and secrets via deployment configuration. Suggested new configuration: `Support__Enabled`, `Support__InboundDomain`, `Support__WebhookSigningKey`, `Support__StaffEmails`, `Support__PublicBaseUrl`, `Support__WorkerEnabled`; exact names and rotation documented at implementation. Confirm proxy permits webhook path and bypasses CSRF only for independently verified provider requests. Separate provider authenticity from sender authority: a valid webhook and opaque address do not authenticate an email sender. Validate exact envelope/verified sender against a maintained authorized staff identity policy; email From alone is spoofable. Require a provider-verifiable, trusted mailbox-origin assertion or route uncertain mail to restricted staff review; if unavailable, require staff UI confirmation rather than silently publishing. Staff UI remains a complete first-release reply path. Parent email replies are optional and must not be activated without independent sender verification.

Parse only new human text conservatively; strip quotes/signatures with explicit review on uncertainty, reject/hold forwards, autoresponders, loops, bounces, attachments, invalid tokens and ambiguous match. Never infer from subject alone. Deduplicate provider event and message identity before any lifecycle change; quarantine uncertainty without content in logs. A final staff email reply needs an explicit staff UI resolve or an authenticated, unambiguous command design; ordinary email replies stay open. Outbox worker commits claims before network I/O, retries definite failures with bounded exponential backoff, and marks ambiguous provider outcomes `unknown` for reconciliation, not blind resend. Staff sees pending/failed/unknown and controlled retry; provider idempotency is used only if verified. Mail outage leaves committed threads readable/replyable and queues recoverable.

Provider comparison (estimates deliberately not invented): Mailgun preserves current sender/domain and likely minimizes migration, but verify inbound API/security, support, quotas and metered message/route/storage costs. Alternatives SendGrid Inbound Parse or Amazon SES inbound may offer routing; compare current published pricing at projected volume, domain/DNS, webhook/auth guarantees, mailbox integration, operational overhead, retries and region. SES may add S3/Lambda and IAM operations; SendGrid adds account/DNS/vendor integration. Record an actual monthly estimate with message volume and plan quotes before selection. Mailgun is provisional first choice, not a verified capability or price. Preserve signed-out contact separately during cutover.

## 7. Release slices and checklist

All slices stay behind a default-off feature flag until the complete first-release gate. Each estimate excludes review and provider provisioning. Tests use the repository's actual test harness and migrations; no production changes without the existing deployment review.

1. **Foundation (2–4 days).** Add migration, `Support/SupportStore.cs`, `SupportEndpoints.cs`, `Program.cs`, API tests `src/api/tests/PipQuiz.Api.Tests/Support/SupportLifecycleTests.cs`. Implement ownership, statuses, events, lock/version, idempotent create/reply/resolve/reopen and outbox insert. Done: invariant each row belongs to exactly one tab, stale resolve conflict, duplicate requests and transaction rollback verified. Rollback: flag off; keep additive tables/data; forward-fix migration rather than deleting user history.
2. **Parent inbox (3–5 days), depends 1.** Add `src/web/src/features/support/` components and styles, `/account/support/[id]/page.tsx`; adapt contact page/form, `Shell.tsx`, account navigation and login return handling. Done: first-contact, list/filter/paging, archive, detail, drafts, deep links, mobile/keyboard and resolved/reopen flows in both designs. Verify focused component tests and new `src/web/e2e/support.e2e.ts` (confirm Playwright test directory/config before creating). Rollback: flag off; retain public form and data.
3. **Staff + outbox (3–5 days), depends 1.** Add staff policy/endpoints, `/admin/support` UI, notes and diagnostics; worker modeled on `Reports/WeeklyMail.cs`, email adapter and API integration tests. Done: search/assign/reclassify, reply, atomic send-and-resolve, independent notes, failed/unknown delivery visible and no blind duplicate. Test Mailpit and injected errors. Rollback worker off and UI flag off; preserve pending jobs for reconciliation, not deletion.
4. **Inbound staff email (3–6 days plus provisioning), depends 3.** Implement verified provider adapter, routing tokens, dedupe/quarantine, webhook tests; configure only after staging proof and authorized release. Done: authorized mailbox reply reaches original thread once; uncertain sender held, duplicates and automated events cannot reopen; provider signing and actual sender trust demonstrated. If sender proof cannot be established, hold all email replies for staff review and block unattended publishing. Rollback route to previous forwarding, disable webhook ingestion, preserve quarantine and outbox; reconcile in-flight events.
5. **Unread + release gate (2–3 days), depends 2–4.** Add read endpoints/count, focused polling, badges and privacy-safe mail/deep links; extend E2E and operations docs. Done: unread final answer in Archive and cross-device read position work, login/deep-link and all release tests pass. Rollback flag off and stop new notifications without losing data. First release includes all slices, including support email replies, inbox, archive, reopen, staff UI and unread.

Prioritized open work: [ ] validate staff identity/provider trust and mailbox routing; [ ] approve retention and support access policy; [ ] implement slice 1; [ ] slices 2–5; [ ] staging migration/rollback and operator training; [ ] controlled release and monitoring. Attachments, parent email replies, import and live push are later decisions, not hidden v1 requirements.

## 8. Verification and rollout

API integration tests with real isolated Postgres: same-reference Pirate Math sequence, two unrelated threads, repeated resolution (idempotent no duplicate event), multiple reopenings, canceled draft, double submission, stale resolve/reply race, concurrent replies, deterministic sequence, duplicate inbound after resolution, unauthorized/automated mail, provider failure/unknown/retry, per-household denial, child denial, staff authorization and note isolation. Assert after every committed transition the record appears in exactly one tab and count includes unread archived final answer. Test cursor boundaries and filtering with equal timestamps.

Browser E2E: first contact -> support asks device details by email -> parent replies in UI -> staff fixes and resolves -> unread archive answer opened a week later -> reopen/reply with same reference and history; unrelated account thread unaffected. Also test signed-out public contact and recovery, archived notification after login and parent-mode unlock, two devices/read synchronization, draft cancellation and failed send, mobile back/scroll, keyboard and screen-reader semantics, both designs. Use fake clock, test identities and a verified inbound fixture; test actual provider round trip separately in staging with test accounts and no child information. Check migration against a production-shaped copy, job concurrency, alerting, webhook replay and feature-off rollback. Monitor queue age, definite failures, unknowns, quarantine, 4xx/5xx, webhook lag and unread consistency without logging content. Record owner, escalation, replay/reconciliation runbook and release approval.

## 9. Decisions, questions and first action

Recommended: status-derived archive; single ordered event/message stream; parent UI plus staff UI and authenticated inbound integration; Mailgun evaluation first; conservative unknown-delivery handling; polling; no initial attachments/import/parent email replies. Open questions: can current Mailgun route provide independently trustworthy staff sender identity, what plan/region and quotas apply, which staff accounts and mailbox aliases are authorized, exact privacy retention and deletion rules, whether household can have multiple independent parent users, support response expectations, and whether billing is an actual topic. If identity cannot be established, manual review is required; do not silently weaken it. First implementation slice is the transactional foundation in slice 1, including its tests and default-off flag.
