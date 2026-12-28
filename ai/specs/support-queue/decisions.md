# Support queue redesign — decisions

## 2026-12-27 — Staff queue is a two-pane inbox

`/admin/support` uses a conversation list and a thread pane. The parent `/contact` inbox stays on the existing `Inbox` component. The staff page had been the same dense form, which hid unread threads, replies, and archive behind stacked filters.

Rejected: restyling the shared parent inbox in the same pass, because parents already have Active / Archive and a compose path that this request did not change.

## 2026-12-27 — Pin is stored on the thread

Unresolved staff threads can be pinned. Pinned rows sort above the rest of the active inbox. Archive clears the pin. The pin lives in `support_threads.pinned` so it survives reload and is the same for every staff session.

Rejected: a browser-only pin, because a refresh or a second browser would lose it.

## 2026-12-27 — Staff queue shows registered name and email

Each staff row and the open thread show the household display name and account email when the conversation belongs to a registered parent. A guest contact with no account still shows the name and email typed on the contact form.

Rejected: keeping the contact-form name ahead of the registered name, because a signed-in parent can type a different name on Contact and the queue should identify the account.

## 2026-12-27 — Staff thread shows newest messages first

The staff thread lists the newest message at the top, with the reply box stuck above the history. The parent thread stays oldest first, which matches the existing parent inbox.

Rejected: reversing the stored sequence. Sequence order stays the history contract; only the staff view reverses the page.
