# Pip’s Pattern Lab

The game opens from **Bonus games** on the homepage or the signed-in hub. Its route
is `/bonus/pattern-lab`. For guest-only development, run `pnpm dev` in `src/web`.
For profile saves use the [Aspire setup](../../src/README.md).

## Playing

Press Play for a guided two-tile example. How to play reopens it without replacing
an active puzzle. Practice is untimed. Challenge clock counts up during active play.
Finishing one puzzle opens the next tier, with or without help.

| Tier | Tiles | What changes |
| --- | ---: | --- |
| Starter | 2–3 | Simple motifs, numbered targets, check marks on matches |
| Explorer | 4 | Rotated pieces in a square, check marks on matches |
| Builder | 5 | Different silhouettes, including gaps, fewer guides |
| Master | 6–8 | Similar patterns differing in arrow direction and symbol position |

Tap a tile then a spot, or drag it. Filled spots swap. When placing a tile from the
tray over another, the displaced piece goes back to its own tray space with its
orientation preserved. Drop outside a spot or the tray to leave the board unchanged.
Select a placed tile and press Return, or drag it to the tray. Tap a selected piece
again to let go. Undo restores all positions and orientations, including those before
a reset or a demonstrated hint. Move and hint counts keep recording effort.

Tab to a tile or spot and press Enter or Space. With focus on the play surface, the
number keys select a piece and then its destination. R turns clockwise, Shift+R turns
counterclockwise, Escape cancels, Delete returns a piece and Ctrl+Z or Cmd+Z undoes.

Hints first mark a target, then select a matching piece, then demonstrate its placement.
A completed picture stays on screen until the player chooses another puzzle or exits.
My patterns shows badges, fewest practice moves and fastest challenge time per tier.
Calm mode and system reduced motion suppress movement. Sound is opt-in and the
active child's parent settings take precedence.

## Engine and saves

The version 1 rules in `src/web/src/features/pattern-lab/engine.ts` use the tray index
as the stable tile identity. Each tile has a slot (−1 in the tray) and 0–3 clockwise
quarter turns. Each pattern has four symbols in reading order. Rotating also turns
the individual arrows. The generator shuffles original decks from a seed, derives a
target from a solved arrangement and starts the board empty. It checks that both
sides have the same multiset of patterns under rotation and avoids recent targets.
Hints match the first incorrect spot to a compatible piece, leaving correct spots
alone. Any visually matching solution is accepted. Uniqueness is unnecessary.

Guest data stays in `pipquiz.pattern-lab.v1.guest` in localStorage, shared by guests
in that browser. Clearing site data clears guest history. If storage is unavailable,
only the open page retains guest progress. Signing in leaves guest data separate.

With an active profile, the game uses the existing parent session and child cookie
through GET and PUT on `/api/pattern-lab/{player}`. The API checks household ownership
and active child, validates poses and tier access, regenerates the target and checks
each rendered tile. Update the browser and API generator fixtures together before
changing the decks or random draws. Changing v1 output would invalidate saved boards.

Migration `202612130000` adds one checkpoint per child and a distinct finish per
child, tier and seed. Apply migrations before deploying the new API. Revision checks
prevent a stale tab from overwriting newer work. A retry of the same write is safe.
Unacknowledged writes are temporarily kept in that tab's sessionStorage so a refresh
can retry them. Signed-in play needs the API to reopen. Close the tab after saving.
The undo stack and current selection are transient. Reload resumes a paused board.

A transaction records the first finish and grants badges in the existing unlocks
table. First Pattern recognizes a finish, Rotation Rookie recognizes a finish with
a turn, and Pattern Explorer, Puzzle Builder and Pattern Master recognize the three
higher tiers. The family hub and scoreboard show these badges. The bonus leaves
daily activities, stars and avatar requirements unchanged. Counts, use of rotation
and elapsed time are reported by the client for personal records. The server checks
the picture itself. There are no competitive rankings. Child deletion cascades
through both game tables and existing unlocks. Rolling back this migration deletes
the game tables and the five badge codes.

## Checks

Run `dotnet test` from `src/api` with Docker running. From `src/web` run
`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and the
[Playwright suite](../../src/README.md) against Aspire. For guests alone, set
`PIPQUIZ_WEB_URL` to the running web origin and run `pnpm test:e2e pattern-lab`.

The engine suite samples 500 seeds per tier, including solvability after a shuffled
start and demonstration hints. Shared seed-42 fixtures catch divergence between the
web and API. API tests exercise household isolation, duplicate requests and cleanup.
Browser checks cover touch emulation, mouse drag, keyboard placement, reduced motion,
blocked storage, duplicate prevention, all tiers, switching players and restoring
interrupted writes. Physical devices and assistive technology still need review
before a public release.
