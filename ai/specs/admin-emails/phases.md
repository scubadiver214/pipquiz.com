# Admin emails — phases

## Phase 1 — Database admin grant

- [x] Migration `202612271800` is applied locally
- [x] `admin_emails` contains `jesfdavis@gmail.com`
- [x] A verified parent on an `admin_emails` row can open support and hint review without config

Verified 2026-12-27:

| Check | Result |
| --- | --- |
| Local migration `202612271800` | `admin_emails` holds `jesfdavis@gmail.com` and `mattmozer@gmail.com` |
| `dotnet test … --filter SupportTests\|HintFeedbackTests` | Passed 5, failed 0 |
| `pnpm typecheck` and Shell eslint | Exit 0 |

Production receives the same rows when the Railway migrations service runs `202612271800`. `jesfdavis@gmail.com` has no local household yet; the grant applies after that address registers and confirms email.
