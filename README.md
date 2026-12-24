# PipQuiz

PipQuiz is a browser site where children ages 7 to 12 practice attention, memory, and the habits of learning in short sessions that feel like play. A parent holds the account. The child meets one clear task at a time, can pause, and keeps a private record of effort.

The goal is a better ten minutes: practice encouraging enough that a child comes back tomorrow.

PipQuiz is an educational activity. It does not diagnose ADHD or any other condition, and it is not a medical treatment. Families do not enter a diagnosis to use it. Gains inside an activity are not claimed to transfer to the classroom until that has been studied.

## Start here

Choose **Watch the Tour** on the homepage or in the menu for a narrated walkthrough with captions and a transcript. You can also [watch the film directly](src/web/public/tour/v2/tour.mp4).

Try **Pattern Lab** as a guest to play right away. To save stars for a child, create a parent account, confirm your email and add a child in **Account**. Choose **Play as**, then **Go to hub**. Try **Shape Shop** under **All activities**. After a level, parents can open **Account → View progress** to see what was practiced and choose whether to receive weekly emails.

[Tour chapter guide and regeneration instructions](docs/product-tour/README.md)

## Status

All numbered slices through 26 are ready for local review. Choose **Play as** on `/account` to open `/hub` for the daily pair and all ten activities. Sprout and Scout each have 27 regular levels plus the branching story “Pip and the Extra Cookie.” The hub also opens the family scoreboard and Avatar Studio. A parent can adjust Pip or review saved conversations in Account.

See [local setup](src/README.md), [verification](ai/specs/phases.md), and [public launch requirements](src/RELEASE.md).

## Mission

PipQuiz helps children practice noticing, remembering, holding back, and trying again, inside activities that stop while the child still wants another turn. A parent can see what was practiced. Stars stay inside the household.

Success for the first version is modest. A child finishes a short session and wants to do another tomorrow. PipQuiz does not replace teaching, intervention, or a clinician.

The first product is for families. The family owns the account. There is no teacher login and no school-held student records. A paid membership can come later. The first households are free.

A one-page note for a school leader is in [ai/briefs/elementary-principal.md](ai/briefs/elementary-principal.md).

## Who it is for

Families with children ages 7 to 12. A parent picks the band in Account under Children. Use Edit to update older profiles. Earned stars and unlocked levels stay with the child.

| Band | Ages | Load |
| --- | --- | --- |
| Sprout | 7–9 | Addition and subtraction, 4–6 step sequences, searches up to 4 × 4 |
| Scout | 10–12 | Multi-step arithmetic including multiplication and division, 5–7 step sequences, searches up to 5 × 5 |

The design suits children who do better when a task is short, the instruction is plain, and the session has a visible end. That includes many children with attention difficulties, and children who simply need a calmer way to practice.

## What a session is

A parent signs in, picks a child, and the child plays for about ten minutes. The hub offers two activities for the day. Stars record the best effort on a finished level. A hard moment coaches the next try, and stars stay where they are.

The browser keeps a 14-day sign-in cookie across restarts. Use during the second week renews it for another 14 days. **Play as** puts the whole browser in child mode. Use **Switch player** in the hub to change children freely. Account and reports ask for the parent password once to return to parent mode. Choose **Play as** again before handing the device back. Log out on shared devices when finished.

Avatar Studio opens at 24 best stars, after a cleared level in math, memory, and kindness. Hats and other parts unlock along the way. The scoreboard lists only the children in that household.

Every play screen has a Break button and a Speak button. A parent can turn on calm mode: less motion, no confetti. Player Sound, Pip Sound, and Pip Narration start on. Parents can turn them off in Account. Existing profiles that still had the old muted defaults are turned on by migration `202612240000`.

## Activities

| Skill | What the child does |
| --- | --- |
| Focus | Find the picture that changed, or the one that matches the target |
| Memory | Watch a short sequence of colors or shapes, then repeat it |
| Logic | Complete a pattern, then walk a small maze |
| Math | Solve coin problems with four possible totals |
| Kindness | Consider a social dilemma and pick a response that respects others |
| Story | Infer meaning and solve fraction problems in a branching picture story |
| Pencil control | Trace a thick path on the screen |
| Both hands | Copy, reverse or swap a left and right pattern |
| Shapes and color | Study rotated shadows, add sides or find the unique polygon |
| Stop and go | Switch between following shapes and words, and wait on a stop cue |

## Bonus games

**Pips Math Puzzle** is available on the homepage, in the hub and at
`/bonus/pips-math-puzzle`. A guest can play without signing up. Find a sum or
product in each group, then use those answers to solve the Pip Finale. Tiny Pips
starts with dots and small sums. New player profiles start at Little Pips for Sprout or Brainy Pips for Scout. Multiplication starts at Brainy Pips.

Practice is untimed. A count-up clock is optional. Bonus stars stay on the device
and have no effect on daily activities, family stars or avatar unlocks. Each selected
child has a separate device save. Guests on the same browser share a guest save.
Use **My progress → Clear progress** to remove the current save and its settings.

See the [math puzzle rules and verification](docs/pips-math-puzzle/implementation-plan.md).

**Pip’s Pattern Lab** opens at `/bonus/pattern-lab` from those same two places.
Turn and arrange two to eight tiles to match a target. Each completed tier unlocks
the next. Hints, pause, undo and an optional clock are available. Guest progress
stays in the browser. A selected child’s puzzle, preferences and personal bests
save to their profile, and badges appear on the hub and family scoreboard.

See [Pattern Lab controls, saves and checks](docs/pattern-lab/README.md).

## Tech stack

Playwright runs the family demo against the local Aspire stack. Installed versions are recorded in [ai/specs/decisions.md](ai/specs/decisions.md).

| Layer | Choice |
| --- | --- |
| Web | Next.js 16, React 19, TypeScript, `output: "standalone"` |
| UI | MUI 9, Quicksand for headings, GT Walsheim for text, Kidza icons |
| Data fetching | TanStack Query |
| Package manager | pnpm |
| Web tests | Vitest, then Playwright for the demo path |
| API | .NET 10 Minimal API |
| Data access | Dapper and FluentMigrator |
| Auth | Parent email and password. Cookie session. `PasswordHasher` from Identity.Core. Email confirmed from a mailed link |
| Mail | Mailpit captures local mail. Mailgun is selected for production |
| Database | PostgreSQL 17, database name `pipquiz` |
| Local host | Aspire 17 (`src/apphost.cs`) |
| API tests | xUnit and Testcontainers |

For the ten regular activities, the API grades every answer, writes stars, and decides unlocks. The browser renders the prompt the API returns. Answer keys stay on the server.

A child is a profile in the parent’s household with a display name and an age band. There is no child password or public child profile. Pip offers local coaching, interactive lessons and scripted conversation. Typed messages, microphone access and optional server-side AI start off. See the [Pip implementation and review guide](ai/specs/pip-intelligent-animation/IMPLEMENTATION.md) for parent controls, history retention and release checks. There is no messaging between players and no advertising.

## Repository

PipQuiz is its own product in this directory. Plans, code, and data stay here.

```text
pipquiz.com/
  README.md          this file
  docker-compose.yml production-image smoke test (not day-to-day local host)
  deploy/railway.md  Railway service layout and variables
  assets/            brand art; pipquiz-main.png is the site logo, pipquiz-pq.png is the favicon
  assets/kidza/      purchased Kidza theme, the design template
  assets/kakooma/    original plan for Pips Math Puzzle
  assets/uzzle/      original plan for Pip’s Pattern Lab
  ai/PLAN.md         short pointer into ai/specs/
  ai/briefs/         notes for people outside the build (includes initial.md)
  ai/specs/          architecture, phases, decisions, and slice prompts
  src/               application code
    apphost.cs       Aspire host (local only): Postgres, migrations, API, web
    api/             .NET solution + Dockerfiles for Railway
    web/             Next.js app + Dockerfile for Railway
```

Hosting is Railway. Do not deploy the repo root with Railpack. Each service uses a Dockerfile under `src/api` or `src/web`. The runbook is [deploy/railway.md](deploy/railway.md).

The logo on every page is `assets/pipquiz-main.png`. The design template is `assets/kidza`, the purchased Kidza theme. Layout, color, type, icons, animation, and decorative graphics are modeled on that folder. The site is React, not the theme’s PHP. Demo photographs of people stay in the theme folder.

The checks are:

```sh
cd src/api && dotnet test
cd src/web && pnpm typecheck && pnpm lint && pnpm test
```

## Privacy

Progress stays in the household. Two children in one family each keep their own stars. The product stores a parent email, a password hash, a display name, and each child’s display name and age band. It does not store a birth date, a diagnosis, a photo, or a school.

## Read next

1. [Mission note for a school leader](ai/briefs/elementary-principal.md)
2. [Spec index](ai/specs/README.md)
3. [Architecture and API contract](ai/specs/plan.md)
4. [Decisions](ai/specs/decisions.md)
5. [Build phases](ai/specs/phases.md)
