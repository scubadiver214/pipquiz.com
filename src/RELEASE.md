# PipQuiz local review · December 13, 2026

All numbered slices through 26 are ready for family-demo review. Use test profiles only. No public deployment was performed.

## Review path

Start Aspire as described in [README.md](README.md). Register a parent, open the link in local Mailpit, and confirm the address. Add Sprout and Scout profiles in Account. Choose a player, then open the hub for two daily suggestions or the full list of ten activities.

Try Focus Find, Memory Garden, Pirate Math and Kindness Table. Check saved progress after a refresh and switch players. The scoreboard is limited to the current household. Turn off “Show everyone’s stars” to see just the active player. A first perfect level earns the captain’s hat. Avatar Studio requires 24 best stars and a cleared level in Math, Memory and Kindness. The pencil template requires 30 stars and an open studio.

Try two incorrect attempts on an untimed Pirate Math item. Ask for a clue, then a demonstration. Check the outcome in Account under Pip history. Try the division lesson from the hub. The [Pip guide](../ai/specs/pip-intelligent-animation/IMPLEMENTATION.md) covers the updated checks, controls and limits. The reviewed configuration runs without a live model. There is no billing, chat between players or public leaderboard.

Before migration `202612130100`, review existing history and the default 30-day retention period. The updated API permanently deletes expired entries at startup and hourly. Keep external AI disabled pending provider eligibility, consent, privacy, moderation and cost review. See the [operator guide](../ai/specs/pip-intelligent-animation/INTELLIGENCE.md).

## Parent Dashboard and weekly reports

Run migration `202612130200` before the updated API and web app. Open **Account → Parent Dashboard** using a verified test account. Reports default to off. Use Mailpit for test delivery. Review [report metrics, retention and delivery recovery](../ai/specs/weekly-progress-report/IMPLEMENTATION.md) before rollout. Production mail and public launch checks remain open.

## Historical verification for numbered slices through 26 · December 12

| Command | Result |
| --- | --- |
| `dotnet build --no-restore -m:1 -v:q` in `src/api` | Passed with no warnings or errors |
| `dotnet test --no-restore -m:1` in `src/api` | 140 passed, 0 failed, 0 skipped with PostgreSQL 17 |
| `dotnet test --no-build --no-restore -m:1 --filter FullyQualifiedName~Tests.Pip.` | 13 passed |
| `pnpm typecheck` and `pnpm lint` in `src/web` | Both passed |
| `pnpm test` and `pnpm build` | 45 tests passed in 9 files. Next.js production build passed |
| `pnpm test:e2e` against local Aspire | 3 passed in 13.4 seconds in Chrome. Disposable households used real play sessions and Mailpit. No client-side star writes |

[Phase evidence](../ai/specs/phases.md) includes viewport checks, the four mascot reactions and the checks for Pip. The tests cover both bands on the server. Chrome coverage is representative and does not include every level, device or browser.

## Public launch remains gated

The release criterion from slice 19 remains in effect.

> public launch still needs a mail provider with SPF, DKIM, and DMARC records behind the verification email that slice 03b built, password recovery that sends mail, and a legal review of children’s privacy, before any real child is invited

Mailgun has been chosen and recovery exists locally. A verified parent can download progress counts from Account → Charts and download. Production mail and recovery delivery still need verification. Complete sender DNS, provider configuration, the privacy page and legal review. Verify Railway migrations, secure cookie-key storage across deploys, proxy forwarding and caller rate limits. Check the remaining environment, key rotation and deployment tasks in [todos.md](../ai/specs/todos.md) and [bugs.md](../ai/specs/bugs.md).

Future additions such as levels four and five, more stories, certificates and membership billing are outside the numbered demo.

### Hint feedback administration

Apply migration `202612160000` before releasing the hint rating controls. Set
`Admin__Emails` on the API to a comma-separated list of verified parent email
addresses. In parent mode those accounts can open **Account → Administration →
Review hint feedback** at `/admin/hint-feedback`. The list defaults to empty. Grant access here before opening the dashboard.

When hint copy changes, regenerate the API’s approved clue list from the repository root:

```sh
node video/hint-lines.mjs --feedback > src/api/src/PipQuiz.Api/HintFeedback/clues.json
```
