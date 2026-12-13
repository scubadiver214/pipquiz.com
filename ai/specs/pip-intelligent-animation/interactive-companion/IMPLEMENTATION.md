# Interactive companion implementation plan

## Assessment and constraints

The current React 19 / Next App Router build uses a layered inline SVG, CSS modules, TanStack Query and separate layouts for Account, play and bonus games. PipHost currently claims global ownership on mount but keeps the chat and timers locally. It re-enters on minimize. The avatar loops indefinitely, the bubble is fixed independently of Pip, and the old corner algorithm returns an overlapping rectangle when space runs out. GameCoach has its own timing and can roll a random greeting at the start of a question. The existing game channel, server-authorized turns, scoring and parent preferences work. Keep these contracts, the original artwork, profile boundaries and browser speech restrictions.

Use the existing React and CSS stack with short transform sequences, measured placement and a single per-tab provider. Use a stable portal for the chat and suspend it on boards. An in-flow game coach consumes the existing channel. Never copy a draft or transcript into browser storage. Preserve the backend animation allowlist separately from local choreography. Use existing settings columns to represent the five levels, with no new migration or change to permissions.

## Incremental slices and acceptance

| Slice | Work and dependencies | Proof before sign-off |
| --- | --- | --- |
| 1 · Discovery | Inspect root and route layouts, SVG layers, positioning, policy, API and account settings. | Trace a greeting, a math hint, a profile switch and deletion. Record risks above. |
| 2 · Character | Reuse the brand layers. Add bounded entries, gestures, sleepy eyes and exits. Centralize motion parameters. | Render both sizes with distinct SVG IDs. Check short motion and still mode. |
| 3 · Controller | After 2, sequence entry, settle, gesture, speech, listen, close and exit. Prioritize explicit actions over ambient motion. | Unit-test variations, interruptions, completion, stale transitions and reduced motion. |
| 4 · Placement | Score both sides and vertical gaps. Support preferred sides and exclusions. Reserve enough space for the entire character and bubble. | Geometry tests for insets, dense obstacles and fallback. Browser checks for rotation, protected controls, dialogs and inline placement. |
| 5 · Conversation | After 3–4, animate opening, resizing and closing, reveal controls after speech, preserve skip, history and focus. | Test keyboard, tap, dismissal, response timing and reduced motion in Chrome. |
| 6 · Behavior | Share one profile budget, suppress active sequences and idle gestures while concentrating, withdraw ignored help, vary eligible dialogue. | Fake time and random inputs verify caps, cooldowns, escalation and non-interruption. Preserve hint costs. |
| 7 · Continuity | After 4–6, mount one persistent owner above the route branches. Use one eligible page slot at a time and suspend on boards. | Browser navigation must preserve a chat, avoid duplicate greetings and isolate active children. Guests receive no account queries from Pip. |
| 8 · Controls | Map Off, On Demand, Minimal, Balanced and Playful to existing controls. Retain custom choices, consent, audio and motion. | Test the mapping and a settings round trip. Verify quiet, disabled and reduced modes. |
| 9 · Verification | Run web and server checks, isolated production build and browser suite. Inspect desktop and narrow layouts. | Record results, constraints and any remaining manual release checks here. |

## What shipped locally

### Character and speech

`motion.ts` separates the browser's entrance, gesture, conversation and exit sequence from the existing server pose vocabulary. Only a completion event belonging to the current motion can advance it. Opening or dismissing takes priority over an idle gesture or repositioning. Six entrances and three exits use the articulated pencil, a short wave, squash and stretch, and a sampled spring. Travel stays local to the available space. `usePipMotion.ts` schedules individual gestures and cancels work when Pip is inactive. Idle motion stops when the character falls asleep. Speech, blinking and other gestures are finite.

`PipCharacter.tsx` holds the speech bubble and character together. `PipBubble.tsx` measures content changes and animates height within a scrollable area. A child can tap the message or press Skip immediately. The response choices appear after the line finishes. Tab moves from the launcher into the conversation. Escape minimizes it and restores focus. Automatic greetings avoid taking focus. Calm mode, the Account motion setting and the operating system preference suppress movement and typing delays.

### Pip’s pointing gesture

The live companion uses an articulated SVG in `PipArt.tsx`. Its bent thumbs-up pose follows [the supplied reference](../../../../assets/pip-animation.png). The illustration is built from separate paths for the pencil facets, ferrule, eraser, glasses, eyes, mouth, arms and gloves. Static branding stays in place. No reference image is downloaded during play.

`pipRig.ts` interpolates the joints over one gesture. Pip blinks and leans, lifts his thumb, turns his eyes toward the target, extends the nearer index finger and returns home. `guidance.ts` checks the route and converts the target’s screen position into SVG coordinates. If there is no clear path beside a target, Pip points from his dock. During requested game help, Pip stays in the space reserved for the coach.

`usePointing.ts` schedules one introduction and accepts deliberate hover or keyboard focus on marked controls. A portal over the page draws the gesture and highlight without taking input or focus. Scrolling away, opening another modal, changing motion settings or removing the target ends the gesture. `pipConfig.motion.point` sets the duration in milliseconds.

| Marker | Eligible surface |
| --- | --- |
| `activity` | Unfinished daily cards and the activity grid |
| `level` | Unlocked levels |
| `practice` | Practice with Pip after the message appears |
| `problem` | The question prompt after tapping Ask Pip in side-by-side play |
| `clue` | The suggested help control in the stacked layout |
| `lesson` | The first playing step of a demonstration |

Use `data-pip-point` only for these app-owned elements. Keep it off answers, locked levels and interactive board content. The animation cannot select a control, request a hint or change a score. Calm mode, reduced motion and disabled instructional animations suppress the pointing sequence.

### Ask Pip on tablets

At 600 CSS pixels and wider, the problem and the coach share a row. The layout reserves a strip between the answers and the help panel. When a child taps **Ask Pip** in untimed play, Pip faces the question. **Show me how** moves Pip alongside the example. Only the character travels within that strip. The child can keep tapping the same answer buttons. Narrow screens retain stacked help, and timed games skip pointing.

For a new activity, use `PlayCard` or mark the shared parent with `data-pip-play`. Mark the prompt text with `data-pip-point="problem"`. The bonus games use this pattern on their own layouts. Keep the help panel outside the board and the question text separate from all answer controls.

### One visit, one companion

The root layout owns the query client and `PipProvider`. Signed-in layouts and the bonus menus use `PipDock` to supply a destination for a single portal. The host loads on demand. Client navigation keeps an open chat and its lesson step alive. A game board removes the portal from the page and suspends the visual tree with React Activity. The existing in-flow `GameCoach` then handles requests through the board's channel. A timed or active sequence starts with a plain **Ask Pip** control. No floating chat or idle animation covers the board.

`interaction.ts` keeps a per-child schedule in memory. There are at most three unsolicited interactions across the hub and game boards during one visit. Explicit requests remain available. An ignored check-in withdraws after 20 seconds. A dismissal extends the cooldown and a second dismissal suppresses automatic offers for the visit. Starting a question never rolls a random interruption. Eligible help can use different wording, and an already open offer can change as the child tries again. The game still owns all scores and hint charges.

A full reload or sign-out ends the in-memory visit. Account settings, saved conversations and server dismissal times retain their existing lifetimes. Switching the active child resets the live conversation. No drafts or transcripts go into browser storage. The enhancement adds no provider, dependency or database migration. The base [learning history migration and retention rules](../LEARNING.md) still apply.

### Placement and game integration

Place a single `PipDock` on an eligible menu and optionally pass `side="left"` or `side="right"`. A page can also mark a preferred rail with `data-pip-prefer="left"` or `"right"` inside main. Add `data-pip-avoid` to any custom protected region. Standard navigation, controls, forms, headings, instructional paragraphs, media and marked boards are detected automatically. An open dialog or navigation menu temporarily hides the companion.

`placePip.ts` scans both sides for space for the whole measured group, accounting for screen insets. It declines a floating position when neither side fits. Movement between valid positions is animated only when the swept rectangle is clear. The fallback uses normal page flow, with a second column for an expanded chat on a wide hub. The browser coalesces geometry reads by animation frame. In a board, use the [existing game channel](../IMPLEMENTATION.md#adding-a-game) and register timed activities in `pipConfig.coaching.timed`.

### Parent controls

In **Account → Pip settings → Interaction style**, choose a level for the current child. These choices use the existing permission and scheduling fields. Advanced changes can display Custom. Switching styles leaves typing, AI, microphone, audio, motion and retention controls alone.

| Choice | Result |
| --- | --- |
| Off | No companion launcher, check-ins or coaching |
| On Demand | A plain launcher waits for a request |
| Minimal | Help at signs of difficulty, without social check-ins or idle prompts |
| Balanced | Default coaching, occasional encouragement and breaks |
| Playful | Friendly hub visits, more varied idle gestures and optional check-ins at natural breaks |

### Review path

1. From the hub, open **Talk to Pip** using Enter. Press Tab to reach **Minimize Pip**. Try a quick reply or choose **Practice with Pip → Telling time** and move to the second step.
2. Open Focus Find. The level chooser retains the clock. Start the board, check that only **Ask Pip** remains, then return to the chooser. The same clock step should resume.
3. At phone width, open the navigation menu. Pip yields to the menu. Close it and use Escape again to minimize the chat.
4. Try Playful with full motion on a fresh visit. Leave the greeting alone and watch it withdraw. Try On Demand and Off, then switch children to check independent settings.

## Verification · December 13, 2026

| Local check | Outcome |
| --- | --- |
| API build and `dotnet test --no-restore -m:1` | No build warnings or errors. 204 tests passed. |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Passed |
| `pnpm test` | 106 tests passed across 19 files |
| `pnpm test:e2e` | All 13 Chrome scenarios passed in 1.8 minutes |

The browser run used a standalone Next production build, local API, disposable PostgreSQL 17 and Mailpit. It covered permission changes, the same clock step across navigation, a suspended coach during play, keyboard order, menu priority, forced collision fallback, a simulated 21-second idle interval, reduced motion and the original game and privacy checks. Desktop, tablet and phone layouts were also visually reviewed at 1440 × 900, 768 × 940 and 375 × 812. These results cover local Chrome. Real-device motion, assistive technology, other browsers and live providers still need separate review. No deployment or changes to the existing Aspire database were made.

### Pointing update · December 13, 2026

To see the new gesture, use Balanced with full motion and open the hub. After the initial gesture ends, hover over a different activity or move keyboard focus to it. Open **Talk to Pip** and wait for **Practice with Pip**, then start a lesson. With reduced motion enabled, the same controls remain available and the overlay stays off.

The web build, type check, lint and 111 unit tests passed. All 14 Chrome scenarios passed, including the new check for the pointing overlay. After the final pose and placement adjustments, the conversation, pointing and requested math help flows passed against a fresh production build. The standalone preview was also exercised with hover, keyboard and click-through input. These are local checks.

### Tablet layout verification · December 13, 2026

The production web build, type check, lint, 111 unit tests and 15 Chrome scenarios passed. The touch test at 600 × 960, 768 × 1024 and 1024 × 768 checked horizontal alignment with the question and the worked example, stable answer bounds, visible controls and dismissal. Additional Chrome touch emulation covered 820 × 1180, 1180 × 820, Focus Find and both bonus games. Physical tablets and Safari remain unverified.
