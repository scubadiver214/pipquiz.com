# PipQuiz • Support inbox and archive

Work in planning mode in the PipQuiz repository. Produce a repository-specific implementation plan for replacing the email-only Contact Support experience with ongoing conversations. Write planning documents only. Leave application code, infrastructure and live email settings unchanged.

## Start with the current implementation

Trace a contact submission from the page through the API to the email provider. Cite actual file paths, services and routes. Inspect parent authentication, child mode, staff roles, database migrations, jobs, navigation, notifications and tests. Separate verified findings from assumptions. Preserve public contact and account recovery for signed-out visitors without exposing private history. Identify whether historical emails are available for import and treat any backfill as a separate decision.

## Design one inbox for different requests

Keep Contact Support as the entry point. Give parents **Active**, **Archive** and **New conversation**. Staff should see corresponding queues. Use the same conversation model for every request.

- Ask “What do you need help with?” Offer Ask a question, Open a support ticket, Report a bug, Suggest a feature and Other. Keep the topic separate, such as login, games, learning progress or billing if applicable. A staff member can reclassify a question as a ticket without losing its reference or history.
- Only show the initial form on first contact or explicit New conversation. Use the authenticated parent's verified contact details. Collect subject and first message once. Save both together, assign a reference such as PQ-10482, queue the email and open the thread. Prevent duplicate submissions.
- Returning parents see their conversations. If everything is resolved, show “You're all caught up” with View archive and New conversation. Keep Archive available even with no active requests.
- Show subject, type, reference, latest public preview, status, unread state and last activity. Search by subject or reference and filter by type, date and unread state within the selected tab. Sort Active by recent activity and Archive by resolution date.
- Open a stable, authenticated conversation link from either tab or a notification. Display the original submission, all public replies and lifecycle events chronologically. Distinguish You and PipQuiz Support with names, timestamps and accessible styling. On desktop use a list and detail pane. On mobile preserve filters and scroll position when returning to the list.
- Provide a multiline reply box, draft recovery scoped to the account and thread, sending feedback and safe retry. Scroll to the first unread response without disrupting reading. Update the account menu and tab badges across devices. Count unread conversations across both tabs, including a final response sent just before resolution.

## Make resolution and archiving one action

Use status to determine tab membership. Preserve the original record, URL, reference, messages and permitted attachments. Keep read state independent. Avoid a second archive flag that can drift out of sync.

| Action | Result | Tab |
| --- | --- | --- |
| Parent starts or replies | Awaiting support | Active |
| Staff begins investigation | In progress | Active |
| Staff sends a public answer | Awaiting parent | Active |
| Parent or staff marks resolved | Resolved | Archive |
| Staff sends a final answer and resolves | Resolved with final answer visible | Archive |
| Parent or staff reopens | Awaiting support | Active |
| An authorized new public reply arrives on a resolved thread | Reopen and apply the sender's usual reply status | Active |

Show **Mark resolved** in Active. Offer staff **Send and resolve** as one atomic operation. A routine answer should leave the thread open for follow-up. Record who resolved it and when. Confirm “Conversation resolved and moved to Archive” with View conversation. Keep the current detail view open so the final answer remains readable.

In Archive show the resolution date, full history and **Reopen and reply**. Reopen on successful submission, so canceling a draft leaves it archived. Preserve every previous resolution and reopening event. Keep unrelated requests separate through New conversation. Internal notes, delivery receipts, duplicate events and automated replies must never reopen a thread. Do not introduce a permanent closure step unless an existing business rule requires it.

Example acceptance scenario — A parent asks why Pirate Math progress disappeared. Support requests device details by email. The parent replies on PipQuiz. Staff sends the fix and resolves. The parent opens the unread answer from Archive a week later and replies that the issue returned. The same reference returns to Active with every message intact. An unrelated account question stays in its original tab.

## Plan email and staff workflows

- Persist messages and outgoing work in one transaction. Deliver asynchronously with retries and visible failure handling. A mail outage must leave the conversation usable.
- Support must be able to reply from the existing mailbox or staff UI. Evaluate the current provider's inbound capabilities first. If insufficient, compare suitable alternatives on cost, setup, maintenance and reliability. Document DNS, webhook verification, routing, environment variables and deployment dependencies. Treat parent email replies as an optional extension.
- Route inbound replies with an opaque thread-specific address. Verify provider authenticity and sender authority independently of the address or subject. Deduplicate before lifecycle changes. Handle quoted text, signatures, forwarded mail, bounces, loops, delayed messages and ambiguous matches. Route uncertain messages to restricted review. Include a policy for late replies racing with resolution.
- Send privacy-conscious notifications with a login-preserving deep link. Keep child details out of email previews and logs. Compare polling with existing live-update facilities.
- Give authorized staff search, assignment, status controls, replies, delivery diagnostics and separate internal notes. Exclude notes from all parent APIs, previews, search, notifications and email.

## Specify the implementation

Propose schema, indexes, migrations, API contracts, authorization and transaction boundaries using repository conventions. Cover conversations, messages, per-user read positions, event history, staff notes, inbound deduplication, routing tokens and notification delivery. Use concurrency checks so a stale resolve action cannot hide a newer reply. Specify pagination, stable message ordering, error states and idempotent retry behavior.

Enforce parent ownership and staff permissions on every operation, including archived content, counts and files. Block child sessions. Address sanitization, abuse limits, retention, deletion and auditability. Treat attachments as optional until private storage, scanning and permission checks are available.

## Deliverables and release checks

Write a README and supporting plans under docs/features/threaded-support/ covering discovery, architecture, schema, APIs, parent and staff screens, email integration, privacy, testing, rollout, costs and a prioritized TODO checklist. Include wireframes for first contact, populated inbox, thread, empty Active and Archive. Diagram the email round trip and resolution lifecycle.

Sequence small testable slices with exact affected files, dependencies, effort, acceptance criteria, tests and rollback. Include inbox, archive, reopening, support email replies, staff replies and unread notifications in the first release. Distinguish optional enhancements.

Test the Pirate Math scenario end to end. Also test two independent threads, resolving twice, repeated reopening, canceled drafts, failed sends, duplicate webhooks after resolution, concurrent replies, email outages, archived deep links after login, cross-account denial, child access denial, private note isolation, mobile navigation and keyboard access. Verify that the same conversation can never appear in both tabs or disappear from both after a committed transition.

Finish with recommended decisions, remaining provider or product questions and the first implementation slice. Stop after planning.
