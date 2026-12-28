# Support queue redesign

Staff inbox at `/admin/support`. Parent contact stays on `/contact`.

## Goal

The admin can see unread conversations, open a thread, read the full back-and-forth, reply, pin an unresolved thread to the top, and archive a resolved thread. Newest conversations and newest messages sit at the top.

## Layout

Two panes, modeled on a standard inbox:

- Left: Inbox, Unread, Needs reply, Archive, search, conversation rows
- Right: selected thread, sticky reply box, newest message first

On a narrow screen the list comes first. Opening a thread hides the list and shows Back.

## Behavior

- Unread rows are marked in text and with a dot.
- Each row shows the registered parent name and account email. A guest contact shows the name and email from the form.
- Pin keeps an unresolved thread above the rest of the inbox until it is unpinned or archived.
- Archive resolves the thread and moves it to Archive. A later reply reopens it.
- Staff tools (notes, mailbox review, delivery retry, assignment) stay available under a disclosure so the main path is read and reply.

## API

- `support_threads.pinned` boolean, default false. Resolve clears it. Pin is staff-only and refused on archived threads.
- Staff list returns `pinned`, `fromName`, and `contactEmail`. Active staff inbox sorts pinned first, then newest activity.
- Staff detail accepts `newest=true` and returns history newest first. Older pages use `beforeSeq`.
