# Support queue redesign — phases

## Phase 1 — Staff inbox

- [x] `/admin/support` shows a two-pane inbox
- [x] Unread conversations are obvious
- [x] Opening a thread shows the message history and a reply box
- [x] Newest conversations and newest messages are at the top
- [x] Unresolved threads can be pinned to the top
- [x] Resolved threads can be archived and opened from Archive
- [x] Rows show the registered name and email, or the guest contact name and email

Verified 2026-12-27:

| Check | Result |
| --- | --- |
| Local migration `202612270000` | `SupportPin` applied |
| `dotnet test src/api/tests/PipQuiz.Api.Tests --filter FullyQualifiedName~SupportTests` | Passed 3, failed 0 |
| `pnpm typecheck` in `src/web` | Exit 0 |
| `pnpm exec eslint src/features/support/StaffQueue.tsx src/app/(app)/admin/support/page.tsx` | Exit 0 |
| Browser, `http://localhost:50653/admin/support` | Inbox listed Parent 3, Parent 2, Parent 1 newest first, with Unread marks |
| Open Parent 3, send a reply | Reply appeared above the original message; status became Waiting on parent |
| Pin Parent 1 | Parent 1 moved above the newer Parent 3 row and stayed marked Pinned |
| Archive Parent 3 | Inbox no longer listed it; Archive showed it as Archived, with Reopen and reply |
| Search `Parent 2` | Only Parent 2 remained |
| Open Parent 1 | Unread count dropped from 2 to 1 |
| `/contact` as the signed-in staff parent | Existing parent inbox still rendered |
| 390px width | List first; opening a thread showed Back to inbox, Reply, Pin, and Archive |
| Name and email, 2026-12-27 | Registered thread showed `Alex Rivera` and `queue.be5cefdb@example.com` in the list and thread header. Guest rows showed the form name and email. `dotnet test …SupportTests` passed 3. `pnpm typecheck` and staff-queue eslint exited 0. |

`pnpm lint` still fails on pre-existing `PipHost.tsx` and `usePipPosition.ts` errors. Those files were not part of this change.
