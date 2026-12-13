# Pip — interactive screen companion

Plan only. Do not start a slice until the user asks to build it. Stop after each slice for review.

The contract is [../PLAN.md](../PLAN.md) section 11. If this prompt and that section disagree, follow section 11 and the newest entry in [../decisions.md](../decisions.md).

Pip’s picture is `pipquiz.com/assets/pip-mascot.svg` (viewBox 512×512). Copy it to `web/public/brand/pip-mascot.svg` and use that URL. Do not redraw it, and do not replace the header logo. The favicon stays `pipquiz-pq.png`. Slice 17’s small SVG face, when it exists, stays the mood face beside a play card. This feature is the corner companion on signed-in pages.

The art is one picture. Motion is a transform of the whole picture: bounce, peek, wave (a short rock), idle bob, a smaller bob while the typewriter runs, a hop for a celebration, a tilt while waiting, and a slide or fade to leave. Eyes and arms cannot move on their own.

## Handing one slice to an agent

Give the agent [../PLAN.md](../PLAN.md) section 11, the newest Pip entry in [../decisions.md](../decisions.md), and the one slice below. They state the file list, then edit. They update [../phases.md](../phases.md) and [../todos.md](../todos.md) in the same session.

Slices 20 and 23 share no files and can run at the same time. Slice 21 waits for both. Slices 22 and 24 can run at the same time after that. Slice 25 waits for 22 and 23. Slice 26 waits for 25.

No new npm or NuGet package. No animation library. No speech synthesis. No model call. CSS and the existing MUI theme only.

Pip is silent. Sound stays on the activity Speak button.

## Shared rules

These bind every slice.

- One `PipHost` mounted from `web/src/app/(app)/layout.tsx`, inside the existing `QueryProvider`. A second mount renders nothing. Public pages, login, register, recover, verify, and reset do not mount Pip. `/play/**` is outside `(app)`, so Pip is not on a play screen. That is the gameplay rule until a later play slice is asked to call `IPipEventSink`.
- The active child is `pq_child`, read with the existing children API. No active child: render nothing. Do not ask the child to type their name.
- Preferences and transcripts are per child, and only for a child in the signed-in household. Live writes (start a conversation, append a message) also require that child to be the active child. A parent may read, delete, and edit preferences for any of their children.
- Pip’s words come from the server catalog. The client sends a trigger, a quick-reply id, or the child’s own short text. It never sends the sentence Pip will say.
- The child’s display name is the only value substituted into a catalog line, and only for the token `{name}`.
- Calm mode, `prefers-reduced-motion: reduce`, and the Animations preference `reduced` all use the still pose. Calm mode also turns unsolicited appearances off. A child can still open Pip.
- Do not move keyboard focus when Pip appears. Do not cover the skip link. The skip link stays at z-index 20. Pip sits at z-index 6, under any MUI dialog.
- Timers and listeners are cleared on unmount and when Pip is disabled. Disabling Pip removes the character on the next render. Old transcripts stay until a parent deletes them.
- Logs and problem details do not contain message text, quick-reply labels, or the child’s display name.

### Timing

One object on the client, `web/src/features/pip/pipConfig.ts`, and the same caps in `Pip/PipLimits.cs`. The server is the authority for anything it stores.

| Name | Value |
| --- | --- |
| Typing | 28 ms per character. A click or tap finishes the line |
| Idle bob | 4px over 2.4s, full animation only |
| Ignored appearance | leaves after 20s |
| Idle on a signed-in page | 90s with no pointer, key, or scroll, then one eligible appearance |
| Frequency low | next unsolicited try after a random 12–20 minutes. Dismiss holds for 90 minutes |
| Frequency normal | 6–12 minutes. Dismiss holds for 45 minutes |
| Frequency high | 3–6 minutes. Dismiss holds for 20 minutes |
| Script length | at most 4 Pip lines, then a short goodbye |
| Safety cap | 280 characters of child text. 8 Pip lines ends the session. 40 messages is the hard stop |
| Recent lines | the last 12 catalog ids are not repeated |

Unsolicited timing uses the random gap. An active “Hide for a quiet screen” uses the dismiss hold. Opening Pip from the launcher ignores both. An ignored appearance uses the random gap, not the dismiss hold. Nothing unsolicited runs on `/play`, with Pip disabled, with random appearances off, or while calm mode is on. An open bubble, a focused field, or text in the field cancels the leave timer.

### Voice

Playful, short, encouraging. One idea per line. Sprout lines stay under 80 characters. Scout lines stay under 140. Quick replies are the main path. Sprout starts with the text field closed behind “Say something else”. Scout may see the field immediately.

Never say wrong, failed, streak broken, you should have, ADHD, diagnosis, I miss you, or don’t leave. Do not ask for a name, age, school, address, or phone. Do not give medical or mental-health advice. A feelings check is three buttons (Great, Okay, Tired) and a warm next line. Do not quote the child’s typed text back.

If the typed text contains an email address or a run of digits long enough to be a phone number, store `[not kept]`, reply with the grown-up line (“That’s something to tell a grown-up you trust.”), and do not log the text.

## Slice 20 — Character foundation

### Scope

The sticker is on signed-in pages, in the bottom-right corner, with the poses above. It can be dismissed for the rest of the tab. This slice has no bubble, no API, and no account settings.

### Depends on

Slices 02 and 04. Not on play.

### Write paths

- `web/src/features/pip/PipHost.tsx` — the only mount
- `web/src/features/pip/PipCharacter.tsx`
- `web/src/features/pip/pipMotion.module.css`
- `web/src/features/pip/placePip.ts` — pure placement
- `web/src/features/pip/placePip.test.ts`
- `web/src/app/(app)/layout.tsx` — render `PipHost` inside `QueryProvider`. Do not otherwise edit the layout

Do not edit `Shell.tsx`, `Logo.tsx`, or `theme.ts`.

### Behavior

- Render only when `GET /api/children` reports an active child. Reuse the `["children"]` query. Do not add a poll.
- The image is `/brand/pip-mascot.svg` at 120px below 600px and 156px from 600px up, square. Alt text is “Pip”. The button name is “Talk to Pip”. Do not rewrite the file. The favicon stays `/brand/pipquiz-pq.png`.
- `placePip` takes the viewport and a list of rectangles marked `data-pip-avoid`. It returns `bottom` and `right`, at least 16px from the edges, plus `env(safe-area-inset-*)`. If a marked rectangle would intersect the sticker, move the sticker up until it clears, and stop at 40% of the viewport height. No marked rectangles means the default corner.
- Position is `fixed`. The sticker does not take space in the page, so the page does not shift.
- Entrance picks bounce or peek once. Then one wave. Then idle, only when animation is allowed. Leave with a short slide and fade.
- `prefers-reduced-motion: reduce` and the active child’s `calmMode` skip every transform. The sticker appears and disappears without travel.
- Dismiss hides the sticker until the next full page load. The state lives in the module, not in `localStorage` or `sessionStorage`.
- The sticker is a button. Enter and Space activate it. This slice’s activation only waves again. Slice 21 opens the bubble.
- `pointer-events` hit the button only.

### Acceptance

- With a child selected, the sticker is visible on `/account` and stays put across a client navigation inside `(app)`.
- With no child selected, it is absent.
- It is absent on `/`, `/login`, and `/play/focus` (that route may 404; the host is simply not in that layout).
- A second `PipHost` in a test renders null.
- At 390px and 1280px the page does not grow a horizontal scrollbar because of Pip.
- Reduced motion: computed animation name is `none`.
- The companion’s `src` is `/brand/pip-mascot.svg`. That file is left byte-identical to `assets/pip-mascot.svg`. The favicon file is unchanged.

### Tests

`placePip.test.ts`: default corner; a rectangle in the corner pushes the sticker up; the sticker never goes above 40% of the height; safe-area insets add to the offset.

### Integration

Later slices replace the tab-lifetime dismiss with the server hold. They do not add another mount.

## Slice 21 — Speech bubble

### Scope

A cartoon bubble above the sticker. Typewriter. Quick replies. Optional text field. Dismiss and minimize. Several turns. This slice talks to the API from slice 23.

### Depends on

Slices 20 and 23.

### Write paths

- `web/src/features/pip/PipSpeechBubble.tsx`
- `web/src/features/pip/typewriter.ts`
- `web/src/features/pip/typewriter.test.ts`
- `web/src/features/pip/HttpPipMessageProvider.ts`
- `web/src/features/pip/pipApi.ts`
- `web/src/features/pip/PipHost.tsx` — open and close the bubble

### Behavior

- The bubble is a paper card with a small tail, max width 280px, growing up and to the left so it stays on screen. It is `role="dialog"` and `aria-modal="false"`. It does not trap focus and does not take focus when it opens.
- The typewriter reveals one character at a time from `pipConfig`. A click on the bubble, or Enter on the “Skip” control, shows the whole line. The polite live region receives the full line once, when typing finishes. It does not announce each character.
- Quick replies are buttons, at most three, min height 64px. The client posts the reply id.
- Sprout: the text field is behind “Say something else”. Scout: the field is visible. Max length 280. Submit on the button and on Enter. Empty text does not send.
- Minimize (X and Escape) closes the bubble and leaves the sticker. The conversation stays open. “Hide for a quiet screen” closes everything and calls dismiss on the API. The control also says “Pip is here to help.”
- While the field is focused or non-empty, the leave timer does not run.
- The provider returns the server payload `{ conversationId, message, quickReplies, action, done }`. `action` is an optional link the server chose from the fixed activity map. The client does not invent Pip’s sentence.
- A failed request shows “I’m here when you’re ready.” once. It does not retry in a loop.

### Acceptance

- A scripted hello types out, and a click completes it.
- A quick reply produces the next server line.
- Escape closes the bubble and leaves the sticker.
- “Hide for a quiet screen” removes the sticker.
- The text field does not receive focus by itself.

### Tests

`typewriter.test.ts`: advancing by one character; finishing early; a speed of 0 finishes immediately; reduced motion finishes on the first step.

The HTTP provider is covered by the API tests in slice 23. This slice does not mock a second catalog.

### Integration

Slice 22 decides when the bubble opens. Slice 21 opens it from the launcher and from a `show(trigger)` function the engine will call.

## Slice 22 — Engagement engine

### Scope

When Pip may appear. Cooldowns, idle, dismiss, and a pause during play. All thresholds come from `pipConfig.ts`.

### Depends on

Slice 21. Reads preferences from slice 23. Does not wait for games.

### Write paths

- `web/src/features/pip/pipConfig.ts`
- `web/src/features/pip/engagement.ts`
- `web/src/features/pip/engagement.test.ts`
- `web/src/features/pip/PipHost.tsx` — run the engine

### Behavior

`engagement.next(state)` is a pure function. Inputs are the preference row, calm mode, reduced motion, the path, whether a bubble is open, whether the field is composing, the clock, `dismissedUntil`, the last unsolicited appearance, and the last input time. It returns `hidden`, `launcher`, or `appear` plus an entrance pose.

- `hidden` when Pip is disabled, there is no active child, or the path starts with `/play`.
- `launcher` when Pip is enabled but an unsolicited appearance is not allowed. The launcher is the sticker as a still button.
- `appear` on a full page load when the dismiss hold has passed (return visit), on the idle delay, or when the random gap has passed. One appearance at a time.
- The launcher always calls `show("manual")`, including during a dismiss hold.
- Idle resets on pointer, key, and scroll. Opening the bubble resets the leave timer.
- Visibility change to `hidden` clears the idle and leave timers. Coming back does not immediately appear.
- The engine reads `dismissedUntil` and `recentStarterIds` from the preference query. It does not poll. It refetches that query after a dismiss.
- Client events use one `EventTarget` in `web/src/features/pip/events.ts`: `USER_IDLE` is emitted by the engine itself. `GAME_COMPLETED`, `HIGH_SCORE_ACHIEVED`, `ACHIEVEMENT_UNLOCKED`, and `LEARNING_MILESTONE_REACHED` may be emitted later. This slice listens and, for those four, asks the server for an unconsumed `pip_events` row instead of trusting the browser. No row means no celebration.

### Acceptance

- Disabled Pip renders nothing, including the launcher.
- Random appearances off leaves the launcher only.
- Calm mode leaves the launcher only.
- A path of `/play/focus` returns `hidden`.
- After “Hide for a quiet screen”, `next` stays on `launcher` until the dismiss hold ends.
- Two appearance decisions in one tick return one `appear`.

### Tests

`engagement.test.ts` covers each row above, plus: composing holds an open bubble; an ignored appearance schedules the random gap; a manual open is allowed inside the dismiss hold; frequency low uses the 12–20 minute window. Use a fixed clock. Do not sleep.

### Integration

Play slices, when someone builds them, record a server event through `IPipEventSink`. They do not import `PipHost`. This slice does not edit `features/play` or `Program.cs`.

## Slice 23 — Backend and persistence

### Scope

Tables, catalog, conversation API, preferences, dismiss, and the event sink. Scripted replies only.

### Depends on

Slice 04. Can run beside slice 20.

### Write paths

- `api/src/PipQuiz.Migrations/202612061800_Pip.cs`
- `api/src/PipQuiz.Api/Pip/**`
- `api/src/PipQuiz.Api/Program.cs` — add `app.MapPipEndpoints();` and its using. Do not register a second rate-limit rejection handler
- `api/tests/PipQuiz.Api.Tests/Pip/**`

Add the `pip` rate-limit policy by configuring `RateLimiterOptions` with `AddPolicy` only. Leave `OnRejected` and `RejectionStatusCode` as auth set them. The policy allows 30 requests a minute per caller IP on conversation starts and message posts. Reads are not limited.

### Tables

`pip_preferences` — one row per child, primary key `child_id`, cascade from `children`.

- `enabled` bool default true
- `random_appearances` bool default true
- `game_recommendations` bool default true
- `achievement_celebrations` bool default true
- `persist_history` bool default true
- `animations` text check (`full`, `reduced`) default `full`
- `frequency` text check (`low`, `normal`, `high`) default `normal`
- `dismissed_until` timestamptz null
- `recent_starter_ids` text[] default empty
- `updated_at` timestamptz

`pip_conversations` — cascade from `children`. Index `(child_id, started_at desc)`.

- `id` uuid pk
- `child_id` uuid
- `trigger` text check (`return`, `manual`, `idle`, `recommendation`, `celebrate`, `milestone`)
- `status` text check (`open`, `ended`, `dismissed`)
- `started_at`, `ended_at` timestamptz. `ended_at` null while open

`pip_messages` — cascade from `pip_conversations`.

- `id` uuid pk
- `conversation_id` uuid
- `sender` text check (`pip`, `child`)
- `body` text
- `created_at` timestamptz

`pip_events` — cascade from `children`. Index `(child_id, consumed_at)`.

- `id` uuid pk
- `child_id` uuid
- `kind` text check (`game_completed`, `high_score`, `achievement`, `milestone`)
- `activity_id` text null
- `created_at`, `consumed_at` timestamptz. `consumed_at` null until Pip has shown it or the parent turned celebrations off

At most one `open` conversation per child. At most three unconsumed events per child; a fourth insert deletes the oldest unconsumed row.

### HTTP

Every route requires a parent session. `{id}` is a child id. A child in another household is 403. An id that exists nowhere is 404. Match the children routes. A conversation or event id that is not that child’s is 404.

| Method | Path | Who may call | Result |
| --- | --- | --- | --- |
| GET | `/api/pip/children/{id}/preferences` | Any child in the household | The row. Create the defaults if it is missing |
| PUT | `/api/pip/children/{id}/preferences` | Any child in the household | 200 and the stored row. 400 if a field is missing or not one of the allowed values |
| POST | `/api/pip/children/{id}/dismiss` | Active child only | 204. Sets `dismissed_until` from the server clock and the stored frequency |
| GET | `/api/pip/children/{id}/conversations?from&to` | Any child in the household | Newest first. `from` and `to` are ISO instants. A range longer than 366 days is 400 |
| GET | `/api/pip/children/{id}/conversations/{conversationId}` | Any child in the household | The row and its messages in time order |
| DELETE | `/api/pip/children/{id}/conversations/{conversationId}` | Any child in the household | 204 |
| DELETE | `/api/pip/children/{id}/conversations` | Any child in the household | 204. Deletes every conversation for that child |
| POST | `/api/pip/children/{id}/conversations` | Active child only | `{ trigger }`. 201 with the first Pip line. Ends any previous open conversation |
| POST | `/api/pip/children/{id}/conversations/{conversationId}/messages` | Active child only | `{ quickReplyId }` or `{ text }`. Returns Pip’s next line. 409 if the conversation is not open. 400 if both fields are set, or neither, or `text` is empty or over 280 characters |
| GET | `/api/pip/children/{id}/events` | Active child only | Unconsumed events, oldest first |
| POST | `/api/pip/children/{id}/events/{eventId}/consume` | Active child only | 204 |

Active child means `HttpContext.ActiveChildAsync()` returns this `{id}`. Otherwise 409 with “Pick who is playing.”

`persist_history` false: the two POST conversation routes still return catalog lines and still update `recent_starter_ids`, and they insert nothing into `pip_conversations` or `pip_messages`. GET still returns rows that were stored earlier.

`enabled` false: POST conversation and POST message return 403. GET and DELETE stay available.

`game_recommendations` false: the picker skips recommendation lines. `achievement_celebrations` false: GET events returns an empty list and consume-all is not required; the engine simply shows nothing. The rows remain until a later celebration is allowed, or the parent deletes the child.

There is no browser route that creates a `pip_events` row. `IPipEventSink.RecordAsync` is the only writer. Tests call it in-process.

### Reply source

`IPipReplySource` has one registration, `ScriptedPipReplySource`. The method receives the trigger, age band, display name, recent ids, the child’s quick-reply id or a small keyword class, and a `PipProgressSnapshot`. It returns a catalog id. The store loads that id’s text and is the only writer of `sender = pip`.

`PipProgressSnapshot` in this slice is the display name, the age band, and empty lists for activities, stars, and badges. It does not query `progress` or `unlocks`. Those tables are not in the database yet.

Keyword class for free text is one of `game`, `score`, `tired`, `secret`, `other`. `secret` is the email or phone pattern. `other` is the default. The reply never includes the raw text.

A catalog test fails the build if an id repeats, a quick reply points nowhere, a Sprout line is over 80 characters, a Scout line is over 140, an action href is outside the fixed map (`/#activities` until `/hub` and `/play/[skill]` exist), or a banned phrase appears.

### Acceptance

- Household A cannot read or delete household B’s conversations, preferences, or events.
- A parent can read a non-active child’s transcript and cannot append to it.
- With history off, a two-turn talk leaves both tables empty and still returns two Pip lines.
- A forged `body` for Pip is ignored because it is not in the request DTO.
- Message text does not appear in the API log.
- Deleting the child removes preferences, conversations, messages, and events.
- The catalog test fails when a banned phrase is added, then the phrase is removed.

### Tests

xUnit, on the existing Postgres fixture, real migrations. One test class for scoping, one for history-off, one for the catalog, one for dismiss math against a clock the test sets. Follow `ChildrenScopingTests` for the 403 and 404 split.

### Integration

Slice 21’s `HttpPipMessageProvider` calls these routes through the existing `/api` proxy. Slice 24 calls the preference and conversation routes. Slice 05, when it is built, may call `IPipEventSink` after a level clear. This slice does not edit play files.

## Slice 24 — Account

### Scope

On `/account`, two cards for the selected child: **Pip preferences** and **My conversations with Pip**.

### Depends on

Slice 23. Can run beside slices 21 and 22.

### Write paths

- `web/src/features/pip/PipPreferencesCard.tsx`
- `web/src/features/pip/PipHistoryCard.tsx`
- `web/src/app/(app)/account/page.tsx` — render both after `ChildrenSection`, inside the existing slot on `AccountSecurity`

Do not edit `AccountSecurity.tsx`. The cards then sit above the Session card.

### Behavior

- The child picker lists the household’s children and starts on the active child. No children: both cards say to add a child, and they do not call the Pip API.
- Preferences are the seven settings in section 11. Switches and a three-way frequency control use the same card style as the children section. Save on change. A failure shows the API’s sentence and puts the previous value back.
- Turning Enable Pip off updates the `["pip","preferences",childId]` cache immediately so `PipHost` unmounts without waiting out a timer.
- History lists newest first. Each row is the local calendar date, then a label from the trigger: Daily check-in (`return`), A chat with Pip (`manual` or `idle`), Game recommendation (`recommendation`), A celebration (`celebrate`), A milestone (`milestone`). The client computes morning, afternoon, or evening from `started_at` in the browser’s zone.
- Date filter is two date fields. The client sends the start and end of those local days as instants.
- Expanding a row shows the transcript. Pip’s lines and the child’s lines are visually distinct. Pip’s side shows the sticker at 32px wide.
- Delete one conversation, and clear all, each ask for confirmation and name the child.
- Turning history off does not hide or delete existing rows. The card says new chats will not be saved.

### Acceptance

- A parent with two children sees one child’s transcript at a time.
- Disable removes the sticker on `/account` without a reload.
- Clear all removes the list and a refresh stays empty.
- Another household’s ids are not in the page.

### Tests

Pure tests for the trigger label and the local-day range. The API tests from slice 23 cover delete and scoping. Browser check: the two cards, a saved switch, an expanded transcript, delete, and the sticker leaving when Pip is disabled. Widths 390 and 1280.

### Integration

Uses the slice 23 routes and the slice 20 host. No new endpoint.

## Slice 25 — Contextual lines

### Scope

The catalog uses what the product can actually know today, and the reply source has a seam for a later model.

### Depends on

Slices 22 and 23.

### Write paths

- `api/src/PipQuiz.Api/Pip/Script/**` — add lines, do not add a second reply implementation
- `api/src/PipQuiz.Api/Pip/PipProgressSnapshot.cs` — still empty of stars until `progress` exists
- `web/src/features/pip/events.ts` — event names only

### Behavior

Lines for triggers the site can cause now: `return`, `manual`, `idle`, and `recommendation`. Recommendation names one of the ten activities and links to `/#activities`. It does not claim a score.

`celebrate` and `milestone` have lines that do not invent a number. They stay unused until `IPipEventSink` has a caller. Do not write that caller in this slice.

Variety: the picker excludes `recent_starter_ids`, then refills the pool when every candidate was recent.

`IPipReplySource` stays the seam. A later model-backed implementation, if the user asks for one, has to live on the server behind this interface, refuse personal data, and keep the catalog test’s banned phrases. This slice does not add that implementation, an HTTP client, or a key.

### Acceptance

- Twelve consecutive return visits do not repeat a starter.
- Recommendations off never returns a recommendation id.
- No line contains a star count or a badge name.
- The catalog test still passes.

### Tests

Extend the catalog and picker tests. No new web package.

### Integration

When slices 05 and 15 exist, a follow-up may fill `PipProgressSnapshot` from `progress` and `unlocks` and pass real counts into lines that already have a `{stars}` token. Do not add that token in this slice. Record the follow-up in [../todos.md](../todos.md).

## Slice 26 — Hardening

### Scope

The safety and accessibility checks that span the feature. Fixes for defects this pass finds, inside the Pip write paths only.

### Depends on

Slices 20 through 25.

### Write paths

Pip files only, plus a row in [../bugs.md](../bugs.md) for anything left broken.

### Checks

- API: scoping, history off, forged Pip text, secret redaction, cascade on child delete, log scrub. Re-run the Pip test filter.
- Web: `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- Browser, signed in, active child: launcher, typewriter, click to finish, quick reply, typed reply, Escape, “Hide for a quiet screen”, disable in account, transcript, delete.
- Browser at 390 and 1280. No horizontal scroll. The sticker clears a `data-pip-avoid` rectangle if one is on the page.
- `prefers-reduced-motion: reduce` and calm mode: no transform animation, no unsolicited appearance, launcher still works.
- Keyboard: the launcher and the bubble controls run from the keyboard. Focus is not stolen when Pip appears.
- One mount: navigating from `/account` to a future `(app)` page does not stack two stickers.
- Performance: no request loop while the sticker is idle. Preferences load with the page. A conversation costs one request per turn.

Playwright stays slice 19. Do not add it here.

### Acceptance

Every check above has a command or a browser note in [../phases.md](../phases.md). Update [../briefs/elementary-principal.md](../briefs/elementary-principal.md) so the public claim matches the feature: a household-only scripted companion, no chat with other children, no open model.

### Tests

No new framework. Add a test only for a hole this pass finds.
