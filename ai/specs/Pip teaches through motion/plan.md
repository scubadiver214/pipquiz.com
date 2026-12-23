# Pip teaches through motion

Planning only. No production code in this pass. The Facebook reel was not played here. The soundtrack was not available, so nothing from it is copied, timed, or used as a voice reference. Timings below are the prompt’s production targets until a local take replaces them.

This plan uses the play shell, coach, rig, and lesson slot that already exist. It does not add an angle game, a second coach, or a motion library.

## 1. What the repo already does

### One real question

Pirate Math, Sprout level 1, item `math-sprout-1-1`.

| Step | Where | What happens |
| --- | --- | --- |
| Render | `src/web/src/features/math/MathPlay.tsx` inside `play/Game.tsx` | Prompt “8 + 5 = ? How many coins?” Eight coins, a plus, five more coins. Four choices: 12, 13, 14, 15. |
| Speak | `play/Speak.tsx` + `play/speakClips.json` | One shared MP3 cue per phrase. Start and duration only. Playback is an `AudioContext` slice. |
| Submit | `play/usePlaySession.ts` `attempt` | One in-flight lock. Posts `{ seq, response: { choiceId } }`. Sends `ANSWER_SUBMITTED` once. |
| Grade | `api/.../Play/Scoring.cs` `ChooseOneScorer` | Correct when `choiceId` equals the catalog answer. Item `b` is 13. |
| Persist | `api/.../Play/PlaySessions.cs` `ApplyScore` | Writes `attempts`. A miss increments `sessions.misses` and keeps the same item. A correct answer advances `item_index` and may complete the level. Stars: 3 if no misses and no hints; 2 if misses + hints ≤ item count; else 1. |
| Feedback | `PlayCard` | Status line “Take another look and try again.” Mood `oops`. The board’s React key is `item.id + "-" + turn`, so the cards remount and the tapped choice is forgotten. |
| Coach | `pip/GameCoach.tsx` | After four misses, and only when instructional animations are on, offers “Show me how.” Accepting calls the hint endpoint once, which spends a hint and can lower stars. The diagram is `lessons/Lesson.tsx`, which auto-advances every 3.4s. |

A wrong `choose-one` answer does not load the next question. These do remove or reset the moment a lesson would need:

- A correct answer replaces the item immediately, and the last item completes the level in the same response.
- The board remounts on every attempt, including a miss.
- `GameCoach` closes an unengaged offer after `pipConfig.leave` (20s).
- `Lesson` advances on its own timer, not on speech.
- A `sequence` miss posts a hint by itself. Pirate Math is not that renderer.
- `GameCoach` can offer help on idle (`slowMs` 60s, `idleMs` 90s). That path must not start this lesson.

### Artwork

`pip_screen_character.png` is not in the repo. Decisions already retired that name.

`assets/pip-mascot.svg` (copied to `src/web/public/brand/pip-mascot.svg`) is a 512×512 vector. It has separate groups: `eyebrow-left`, `eyebrow-right`, `eye-left`, `pupil-left`, `eye-right`, `pupil-right`, `mouth`, `tongue`, `letter-p`, `letter-q`, `eraser`, `ferrule`, `pencil-body`, `pencil-tip`. It embeds no bitmap. The app loads it as an image for the logo, history thumbnail, and bonus sticker, so those groups cannot move at runtime. Leave both files byte-identical.

The performance rig is `src/web/src/features/pip/PipArt.tsx`. It redraws Pip as inline SVG (`viewBox="26 0 448 448"`) with `data-part` layers for eraser, ferrule, pencil body, tip, glasses, `letter-p`, `letter-q`, each eye, pupil, eyebrow, mouth, tongue, and both arms. Pupils already take a `look` point. Blink is a vertical scale on the eye. Brows and the mouth move by CSS transform of one path each. The mouth is a single open smile (`#691027`). There are no rest, closed, wide, or round mouth shapes. `pipRig.ts` can bend the pencil. This performance keeps `bend` at 0 so the pencil stays rigid.

`PipAvatar.tsx` drives that rig with `requestAnimationFrame` and `pipRig.gesture`. States live in `pipState.ts`. `teaching` exists. Talking is an 8-beat CSS scale on the whole mouth, not a viseme.

### Verified capabilities and gaps

| Path | Symbol | Current behavior | Proposed change |
| --- | --- | --- | --- |
| `features/pip/PipArt.tsx` | `data-part` eyes, brows, mouth, eraser | Live vector face. One smile path. | Add six mouth paths and a raised-brow path. Keep the viewBox and the p/q letters. |
| `assets/pip-mascot.svg` | grouped vector | Logo image. Not a rig. | No edit. |
| `features/pip/pipRig.ts` | `look`, `ease`, `envelope` | Gaze and joints on one clock. | Reuse for diagram aims. Force `bend` 0 and lag the eraser 60ms in the lesson clock. |
| `features/pip/GameCoach.tsx` | `intervention`, `Lesson` | Help after misses. Hint spend on accept. 20s dismiss. | Hold the board, suppress idle offers, play the motion lesson without a second hint. |
| `features/pip/gameEvents.ts` | `ANSWER_INCORRECT`, `REPEATED_INCORRECT_ANSWERS` | Same item stays on a miss. Second miss publishes the repeated event. | Remember the tapped `choiceId` on the client. Add a lesson hold. Do not add a game event that scores. |
| `features/play/Game.tsx` | board `key` | Remounts after every attempt and restores keyboard focus. | While held, keep the same board instance and skip the focus steal. |
| `features/play/usePlaySession.ts` | `locked` | One attempt at a time. | Lesson buttons never call `attempt`. |
| `features/play/Speak.tsx` | `speakClips.json` | Phrase cues. Abort on tab hide. No word marks. | Lesson clock is separate. Fixed lines get their own versioned bank. |
| `features/pip/pipSound.ts` | oscillator chirp | Tap confirmation only. | Do not use it as the teaching voice. |
| `features/pip/lessons/Lesson.tsx` | 3.4s timer | Step player for catalog diagrams. | Leave it for current hints. New performance does not use that timer. |
| `features/pip/lessons/Diagram.tsx` | `tenFrame` | Ten dots, no moving counters. | Milestone 4 adds the 8+5 motion beside this, as its own scene. |
| `features/pip/pipApi.ts` | `Preferences` | `enabled`, `instructionalAnimations`, `animations`, `narration`, `sound`, calm via the child. | Honor all of them. No new preference in the pilot. |
| `features/children` | `c.active` | Header “Playing as …”. Play redirects to `/hub?choose=1` with no active child. | Cancel the lesson when `child.id` changes. The page already remounts `Game` on that id. |
| `features/pip/PipHost.tsx` | `engagement.next` | Random lines only on `/hub`. The layout dock still shows a launcher on `/play`. | Hide that launcher for the whole lesson. |
| `api/.../Pip/PipAssistance.cs` | `clue` or `visual` | Offered, accepted, declined, solved. No dialogue. | Reuse `visual`. Do not store lines. |
| `features/reports/activity.ts` | `report_samples` | `pulse`, `pause`, `return`, `exit`, `encourage`, `suggest`. No prompts. | Do not add kinds in the pilot. |
| `pipConfig.coaching.timed` | stopgo, memory, hands, pencil | No automatic coaching. | Motion lessons stay off there too. |
| Star Watch | `features/star-watch`, `dev/focus` | Separate check-ins. Not the play catalog. | Do not mount this lesson there. |
| `src/web/package.json` | React 19, Next 16, MUI 9 | No Framer Motion, GSAP, Lottie, or Spring. | Add none. |
| Angle content | catalog JSON | No angle item, no degree question. | Dev preview only. |

`ai/specs/pip-intelligent-animation/teaching-animation-kit/IMPLEMENTATION-STATUS.md` says no inspection was done. That status is stale. `features/pip/lessons/` and `GameCoach` are the live teaching code. Do not build that kit’s slices 00–10.

### Pilot game

There is no angle activity. The scissors lesson is a development preview inside the existing shell (`PlayCard`, `Game`, `GameCoach`), with a local fixture and no `POST /api/play/sessions`. It must not appear on a live catalog item.

The first real adapter is Pirate Math, because that question already has a coach, an arithmetic spec, a hint, and server scoring.

**Misconception.** On `math-sprout-1-1` the child chooses `a` (12) for 8 + 5. The nearest on-screen undercount. The lesson does not claim to know why they chose it.

**Demonstration.** A ten-frame shows eight filled cells and two empty ones. Two of the five extra dots slide into those cells. Three stay outside. The caption is the idea already in the hint: make ten, then add what is left. The child still picks 12, 13, 14, or 15. Pip does not tap a choice. That scene is milestone 4. Milestone 3 only attaches the hold, cancel, and scoring fence to this item, still using the current coin lesson until the ten-frame scene exists.

## 2. Performance

One continuous take. The child can follow it with sound off. Body motion settles before the eyes, except the eyes lead by about 120ms when a new target appears. When the diagram moves, the body holds still and the pupils follow the moving part. Before any question, Pip looks back at the learner and pauses.

Coordinates are fractions of the play card. Origin is the top left. Test at 320×568, 390×844, tablet landscape 1024×768, and desktop 1280×800. Add `env(safe-area-inset-*)` to the peek and the bottom controls. Spoken type stays at least 1.125rem. Controls are at least 44×44px. If the caption needs more than two lines, the teaching surface scrolls. The diagram does not jump to make room. On a short screen, Pip sticks to the top of that scroller and the controls stick to the bottom.

During retry the question and both cards stay mounted, in the same order, at full size. During the teaching beats the question scales to 0.72, moves to the top of the card, and drops to opacity 0.55. It is not unmounted and not `display: none`. Desktop keeps the quiet question in the left 46% and the sheet from x 0.42 to 0.98.

### Beats

| Beat | Time | What the child looks at | Pip | Sheet and diagram |
| --- | --- | --- | --- | --- |
| Idle | while thinking | The two cards. Purple p and q stay readable in the sliver. | Eyes and a little pencil only. Anchor about (0.08, 0.90), visible height 0.10. Pupils rest. No bob, no sway, no hint. | No sheet. |
| Notice | 0–150ms after an eligible miss | The chosen card, then Pip’s face. | Pupils move to that card in 100–150ms. One brow lifts. The whole rig tilts 5°. Hold. Curious, not scolding. | Soft tint on that card plus a retry arrow with the name “Try again.” No screen shake. |
| Enter | next 520ms | Pip, then the two-line caption. | Dip 4px for 80ms, rise 320ms with about 6px overshoot, settle 120ms. Eraser follows the body by 60ms. Pencil stays straight. Eyes move 120ms before the rise. | Rounded sheet, top edge about −4°. Pip on its leading edge, (0.04, 0.72). Two horizontal lines beside Pip, from x 0.38. |
| Teach | 450–550ms | The idea glint, then the diagram. | Same instance rides the sheet’s left edge to (0.04, 0.06). No second Pip, no remount. | Sheet grows to y 0.02. Text in the middle band. Diagram below, about y 0.38–0.82. One-shot glint on the ferrule, 120ms. |
| Speak | on the clock | The word that matches the moving part. See the script. | Eyes, lids, brows, pupils, mouth, and tip highlight are named layers. Eyes arrive 120ms before the mouth pose. | Captions reveal by phrase inside a box already sized for the full line. |
| Return | fold, same durations reversed | The original cards. | Mouth closes. Pip looks at the learner, then at the cards, then tucks to the peek. | Sheet folds on the same path. Focus returns to the previously focused choice, or the first card if the pointer was used. |
| Success | after a later correct answer | B’s opening, then Pip’s smile. | One nod, warm smile, then tuck. | Trace B’s arc once. Then the game’s normal “Try the next one.” |

Reduced motion skips travel. Swap still poses, swap captions, and show a labeled before/after of the diagram. The same controls remain.

### Six frames for review

1. **Peek.** Eyes over the bottom edge. Both openings visible. No caption.
2. **Reaction.** Tilt, one brow, pupils on A, retry mark on A.
3. **Expanded stage.** Pip upper left, phrase in the middle, scissors not yet drawn.
4. **Stretch.** Long blades, faint short endpoints, one fixed arc.
5. **Rotation.** Blades at the wider opening, arc mid-sweep, pupils on the moving tip.
6. **Return.** Cards back, Pip waiting, no caption motion.

### Rig poses

Mouth `data-mouth`: `rest`, `closed`, `open`, `wide`, `round`, `smile`. `smile` is the path PipArt already draws. The other five are new paths around the same mouth center, inside the face, so the pencil silhouette does not change. Brows: `rest`, `raise-left`, `raise-right`. A raised brow is a new short path plus a small translate, stroke `#ffed89`. Lesson poses, mapped onto those layers:

| Pose | Brows | Eyes | Mouth |
| --- | --- | --- | --- |
| Rest / idle peek | rest | open, pupils center | rest |
| Thinking | raise-left | pupils up | rest |
| Explaining | rest | on the cue target | open, wide, or round from the manifest |
| Waiting | raise-left | on the learner | closed |
| Delighted | both slightly high | on the learner | smile |

Blink is the existing eye scale, once before a gaze change, never on a loop during idle. Pointing uses `pipRig` aim at diagram coordinates from the cue, not a fixed corner of the screen.

Compare: a six-frame mouth sprite matches art effort and loses live pupils. Lottie or Framer Motion adds a dependency the app does not have, and neither one aims the existing rig at a pivot. **Use the layered `PipArt` SVG and the existing animation frame clock.** Sheet height can be a CSS transform driven by that clock. Do not add a package.

## 3. First playable lesson

Dev fixture only. Title the child hears: “Which angle opens wider?”

Two equal cards. Same baseline, pointing right (0° is +x). Equal arc radius. Degree numbers are not drawn.

| Card | Opening | Ray length | Role |
| --- | --- | --- | --- |
| A | 20° | long, 108 in the lesson viewBox, 78 inside the card | Tempting choice |
| B | 65° | short, 62 in the lesson viewBox, 46 inside the card | Wider opening |

Card boxes are both 148×120. Arc radius inside a card is 28, which is shorter than B’s rays so both arcs sit on the rays. Labels are “A” and “B” only.

### Geometry

Lesson viewBox `0 0 320 200`. Pivot `P = (160, 118)`. Arc radius `R = 36`.

```text
endpoint(P, L, degrees) =
  (P.x + L * cos(radians), P.y - L * sin(radians))
```

SVG y grows downward, so the minus sign keeps a positive angle above the baseline.

Each blade is a rounded stroke of constant width 14 from `endpoint(P, 8, degrees)` to `endpoint(P, L, degrees)`. Its handle is the same shape on the opposite ray: `degrees + 180`, handle length 28, and that length does not change when the blade stretches. Rotating an opening rotates one blade and its opposite handle by the same delta around `P`. The other pair stays on the baseline. Stretching writes a new `L` only. It does not scale the handles, the arc, the pivot, or the viewBox.

The arc is the minor sector from the baseline to the opening at radius 36. Sweep stays the short way. A 16px leader from the arc’s midpoint carries the word “angle” in the ink `#281530`. Arc stroke is `#d64d15` at 4px, the accent `Diagram.tsx` already uses for the clock’s minute hand, so the cue is a stroke plus a word, not color alone.

Demonstration scissors start at blade length 72 and opening 20°. Stretch goes to length 120 with degrees unchanged. Old tips stay at opacity 0.35. The open-wider beat keeps length 120 and moves the free blade from 20° to 65°.

Tests, pure functions, no DOM:

- Opening degrees stay 20 while length goes from 72 to 120.
- Distance from pivot to the blade tip changes. Distance to the handle tip stays 28.
- During the sweep, tip distance stays 120 and the opening goes from 20 to 65.
- Arc radius stays 36 in both beats.
- Card A’s opening is 20 and card B’s is 65, with equal arc radii.

### Script

Clock starts at the incorrect tap. Spoken words stay as written. The 0.6–3.0s slot is about 175 words per minute for seven words. The delivery target is 125–145. Keep the words. After the take exists, move cue times to the file. Do not speed “long” up to save the slot. A first-pass budget at 135 words per minute puts that line near 3.1s, so the later cues shift with it.

| Target | Pip says | Visible action |
| --- | --- | --- |
| 0–0.6s | Silence | Notice A. Rise. Both openings stay visible. |
| 0.6–3.0s | “Those lines are long! Let’s look closer.” | On “long,” look at A. Then look at the learner. Reveal each phrase beside Pip. |
| 3.0–5.8s | “Imagine a pair of scissors.” | Lift the sheet. Look at the hinge, then draw blades and handles. |
| 5.8–8.8s | “See this little opening? That’s the angle.” | Trace the arc on “opening.” Leader and the word “angle” on that word. Hold. |
| 8.8–12.5s | “Let’s stretch the blades. Did the angle change?” | Lengthen blades on “stretch.” Hinge, directions, and arc stay. Look at the learner. Wait. |
| After the prediction | “The blades got longer. The opening stayed the same.” | Faint old tips, one arc. |
| Next 3s | “Now watch it open wider.” | Rotate on “open.” Arc sweeps 20° to 65°. Eyes follow the tip. |
| Return | “Your turn. Which angle opens wider?” | Handles fade. The two rays remain, then the original cards. Silence. |
| Success | “You found it! B opens wider.” | Trace B’s arc once. Smile, nod, release the game. |

Prediction controls: “Yes,” “No,” and “Show me.” No countdown. They never call `attempt`, `hint`, or the assistance “solved” stage.

- Yes: run the stretch again, slower, with the original arc pinned.
- No: nod once, as in “that’s what you saw,” then the same explanation.
- Show me: go straight to that explanation.

All three join at “The blades got longer.”

First-try correct: skip the scissors. One line, “You found it,” and an optional “Show me why” that can play the lesson without spending another hint. A follow-up check inside the fixture swaps the openings and the lengths, so a long ray can be the wider one. Labels and the correct card come from that fixture data. Do not add this item to the catalog.

Second miss on the original pair: place both vertices on one baseline, draw the rays at the same length, and leave both arcs up. Offer “Watch it again” once and “I’ll try.” A third miss does not start the lesson again. The normal “Take another look” line remains, with Hint and Break.

### Sample manifest

One file, `features/pip/lessons/angleCue.json`, authored by hand for the pilot. Times are seconds on the clip.

```json
{
  "id": "angle-long-1",
  "locale": "en",
  "text": "Those lines are long! Let’s look closer.",
  "audio": "/speak/angle-lesson-PLACEHOLDER.mp3",
  "duration": 3.1,
  "words": [
    ["Those", 0.0], ["lines", 0.28], ["are", 0.52], ["long", 0.78],
    ["Let’s", 1.45], ["look", 1.72], ["closer", 2.05]
  ],
  "mouth": [
    [0.0, "rest"], [0.12, "open"], [0.7, "wide"], [1.2, "closed"],
    [1.45, "open"], [2.4, "rest"]
  ],
  "markers": [
    { "name": "long", "at": 0.78, "gaze": "card-a" },
    { "name": "learner", "at": 1.45, "gaze": "learner" }
  ]
}
```

Later clips use the same shape. `opening` anchors the arc. `open` anchors the blade rotation. `stretch` anchors the length change. If audio time and marker time differ by more than 100ms, snap the diagram to the audio clock. The mouth is `closed` whenever no clip is playing.

Captions show the current phrase. The status region receives the whole phrase once. It does not also announce each word.

## 4. Voice

Provisional delivery, because the reel was not heard: one curious child nearby. Bright, warm, lightly playful. “Long” is a shared notice. “Look closer” softens. “Opening” gets room. A real pause after the question. “You found it” smiles and stays small. About 125–145 words per minute inside speech. Extra silence is outside the words. No baby talk, no pinned high pitch.

**Default.** The local Kokoro voice the repo already uses: `af_heart`, speed 0.88, 24 kHz, `video/speak.py` and `video/pip-voice.md`. Three auditions are three reads of this script on that voice, loudness-matched, not three vendors:

| Take | Direction |
| --- | --- |
| A | Gentle conversation. Speed 0.88. This is the default if listening is inconclusive. |
| B | Brighter. Slightly faster, still under 145 words per minute on the short lines. |
| C | Quieter and slower. The reassuring read. |

Score each on a phone speaker: words clear, warmth after a miss, pace, fatigue after five replays. Similarity to the reel stays unscored until someone listens to it. Do not extract that audio and do not clone the performer.

No paid vendor is named. Current prices were not rechecked, and this pass does not call a synthesis API. Marginal cost of the local takes is $0. If a licensed stock voice is chosen later:

```text
pilot cost = clip count × average characters × price per character
100 lessons ≈ 100 × 8 clips × 40 characters = 32,000 characters
```

Assumptions: eight short lines per lesson, 40 characters average, no child-specific lines. Replace the price with the vendor’s published rate before anyone is billed. Word timing has to be in the vendor’s response or from a local aligner. The current `speak.py` stores only clip start and duration.

**Workflow.** Write the line in the manifest. Generate with `video/speak.py` into a new bank, content-hashed like the other files under `public/speak/`. Listen for “angle,” “opening,” and “wider.” Normalize to the same peak as `assets/sounds/pip-reference-preview.mp3`. Changing a word changes the hash and the manifest path. Old files can stay until the next cleanup. Credentials for any future vendor stay in the video environment, never in the client. No child name, no answer text, no microphone, no live model call.

### Clock

One clock owns audio, mouth, captions, gaze, and diagram cues.

- Master is `audio.currentTime` while a clip plays.
- Mute keeps the master on `performance.now()` and leaves the speaker silent.
- If autoplay is blocked or the file 404s, start that silent master immediately and show a sound button.
- Tab hide pauses audio and the master. Coming back does not resume. Resume is a button.
- Pause, resume, replay line, replay lesson, mute, skip, and dismiss are buttons on the sheet.
- Skip and dismiss jump to the returned cards, cancel queued markers, and release the hold.
- Replay line seeks to that clip’s start. Replay lesson seeks to 0.
- A token increments on navigation, item id change, and profile change. Late audio callbacks with an old token do nothing.

## 5. Integration

```mermaid
stateDiagram-v2
  [*] --> Peek
  Peek --> Notice: eligible miss or Show me why
  Peek --> Ack: first try correct
  Notice --> Enter
  Enter --> Teach
  Teach --> Predict: stretch finished
  Predict --> Explain: Yes or No or Show me
  Explain --> Sweep
  Sweep --> Handoff
  Handoff --> Waiting
  Waiting --> Success: correct attempt
  Waiting --> Compare: second miss
  Compare --> Waiting: child retries
  Waiting --> Done: third miss or exit
  Success --> Done: nod finished
  Ack --> Done: dismissed or lesson finished
  Notice --> Done: skip, dismiss, error, navigation
  Teach --> Done: skip, dismiss, error, navigation
  Predict --> Done: skip or dismiss
```

`Done` always clears the hold, including a thrown error and an unmount.

### Contracts

```ts
type LessonHold = {
  itemId: string;
  choiceId: string | null;
  reason: "miss" | "help" | "show-why";
};

type LessonCommand =
  | { type: "start"; hold: LessonHold }
  | { type: "predict"; choice: "yes" | "no" | "show" }
  | { type: "transport"; action: "pause" | "resume" | "replay-line" | "replay" | "mute" | "skip" | "dismiss" }
  | { type: "cancel"; token: number };

type Cue = {
  name: "long" | "hinge" | "opening" | "stretch" | "open" | "learner" | "trace-b";
  at: number;
  gaze: "card-a" | "card-b" | "hinge" | "tip" | "learner";
};
```

`choiceId` is captured in the button click, before `attempt` returns and the board would have remounted. The server response stays the source of correct or incorrect.

### Who owns input, focus, and score

| State | Input | Focus | Score |
| --- | --- | --- | --- |
| Peek | Game buttons. Coach launcher stays. | Game, as today. | None until a real attempt. |
| Notice through Sweep | Sheet only. Game buttons disabled, not submitted. | Moved to the sheet title. | None. Prediction is local state. |
| Waiting | Game buttons again. | Restored to the prior choice control. | The next `attempt` is the only score event. |
| Success | Game, after the nod. | Game’s existing complete or next-item path. | Already scored by that attempt. |
| Cancel | Game. | Launcher or the board, whichever was open. | Unchanged. |

Pseudocode for the pieces:

```text
lesson controller
  on ANSWER_INCORRECT
    if flag off or prefs block it or activity is timed or phase is not playing: return
    if misses == 1 and reason is help: start
    if misses == 2 and this item has not played yet: start
    if misses > 2: do not start
  on start
    token++
    hold item id
    suppress coach idle and the hub launcher
    play clock from 0
  on clock marker
    if token matches: rig.gaze, diagram.action, caption.phrase
  on unmount or item change or child change
    cancel token
    release hold

rig
  input: gaze target, mouth name, brow name, reduced
  eyes move first
  eraser delay 60ms
  bend stays 0
  reduced: set the end pose and return

diagram
  input: length, degrees, showHandles, showOldTips, arcEnd
  endpoints from pivot, length, direction
  never a scale() of the whole svg

audio clock
  if clip and not muted and context is running: master = audio.currentTime
  else: master = elapsed silence
  if abs(audio - master) > 0.1: snap markers to audio
  on hidden: pause
  on resume button: continue from master

game adapter
  Pirate Math only, item math-sprout-1-1, behind the flag
  passes choiceId into the hold
  does not call hint() for an automatic miss lesson
  Help me, before any miss, uses the existing hint() once
  replays do not call hint() or attempt()
```

Accepting “Show me how” today always posts a hint when `game.hints` is 0. An automatic lesson after a miss must not do that again. The miss is already stored. “Help me” before a miss still uses that one hint, matching the sentence already under the coach: a lesson uses one game hint. Replays, prediction, and animation callbacks do not.

Assisted versus first try is the rule in `Scoring.Stars`: a miss or a hint removes the third star. `PipAssistance.MarkSolved` already records that a visual was open when the item was answered correctly. Keep that. Do not add a second reward path.

### Preferences, assessment, flag, metrics

Start only when Pip is enabled, instructional animations are on, the child is not in calm mode, and the activity is not in `pipConfig.coaching.timed`. Reduced motion still shows the lesson, as stills. Sound off or narration off uses the silent clock. Do not start from `USER_IDLE` or from a slow correct thinker.

Star Watch and the focus demo do not import this module.

Flag: `PIPQUIZ_MOTION_LESSON=1`, development only, same idea as `PIPQUIZ_FOCUS_PILOT`. Default off. There is no general feature-flag service. Unset is the rollback.

Follow-up correctness is the next catalog item’s existing `attempts.correct` (Pirate Math’s next prompt is 9 + 7). Retries are `sessions.misses`. Skips and replays stay in the dev preview console until a parent-facing aggregate exists that stores counts and not lines. Do not write dialogue into `pip_assistance` or `report_samples`.

### Accessibility

Keyboard reaches every sheet button. Focus is visible. Escape dismisses and restores focus. The diagram’s name changes with the beat: “A small opening between two blades.” then “The same opening with longer blades.” then “A wider opening. The blades are the same length.” The text explanation is the caption, available when muted. The retry mark is an arrow plus text, not a color by itself.

## 6. Roadmap

Estimates are one person, after this plan. They are not measurements.

### Milestone 1 — Map, art, auditions, storyboard

Owner: design with the frontend rig.

| | |
| --- | --- |
| Files | This plan. Later, three mp3 takes under `video/` scratch, not `public/speak`, until one is chosen. |
| Tasks | Repo map and storyboard are in this file. Generate takes A, B, and C with the local Kokoro command. Score the listening sheet. Sketch the six mouth paths on top of a `PipArt` screenshot. |
| Estimate | 2 days. The map and frames are done. |
| Risk | A mouth path that no longer looks like Pip. Reject it before wiring cues. |
| Tests | None. Human listening and a side-by-side still. |
| Done when | One default take is chosen, or take A is accepted as the default, and the six frames match the table. |
| Rollback | Delete the scratch audio. |

### Milestone 2 — Playable angle lesson

Owner: frontend, with one audio drop-in.

| | |
| --- | --- |
| Files | Proposed: `features/pip/lessons/angles.ts`, `angles.test.ts`, `Scissors.tsx`, `AngleLesson.tsx`, `angleCue.json`, `useLessonClock.ts`. Edits: `PipArt.tsx`, `avatar.module.css`, `pipRig.ts` only if gaze needs a held target. Dev host: `src/web/dev/motion/` on the same pattern as `dev/focus`, rendering `PlayCard` with a local channel. No catalog JSON. No API. |
| Tasks | Geometry and tests. Mouth paths. Sheet, clock, prediction, second-miss compare, replay, mute, skip. One encoded take. Preview that can jump to each beat, play at 0.5×, and run with the audio file missing. |
| Estimate | 8–12 days. |
| Risk | Board focus logic in `Game.tsx` fights the sheet. Keep the fixture’s board outside a live session so scoring cannot move. |
| Tests | `pnpm exec vitest run src/features/pip/lessons/angles.test.ts` and a preview component test for double-tap, skip mid-word, replay after mute, and a stale token. |
| Done when | A reviewer can play the script on the real card, answer again, and see that no request hit `/api/play`. |
| Rollback | Remove the dev script. Nothing in production routes imports it. |

Snapshots: peek, reaction, expanded stage, stretch, rotation, return. Record one phone and one desktop pass with audio before calling the milestone reviewed.

### Milestone 3 — Pirate Math

Owner: frontend. API only if a test proves the client is about to post a hint.

| | |
| --- | --- |
| Files | `GameCoach.tsx`, `Game.tsx`, `usePlaySession.ts` (capture `choiceId` only), `gameEvents.ts` if the hold belongs next to the channel. Gate with `PIPQUIZ_MOTION_LESSON`. |
| Tasks | On the second miss of `math-sprout-1-1`, hold the same board, suppress idle and the corner launcher, and run the existing coin lesson under the new clock. Release the hold on skip, dismiss, error, pause, navigation, and profile change. Prediction-style buttons are not on this item yet. Confirm a replay does not increment `hints` or `misses`. |
| Estimate | 4–6 days. |
| Risk | The 20s coach timeout or the 3.4s lesson timer dismisses the sheet. The motion clock replaces both for this hold. |
| Tests | Extend `coaching.test.ts` and `lessons.test.tsx`. `dotnet test --filter FullyQualifiedName~ScoringTests` stays green without an API edit. |
| Done when | Choosing 12 twice opens one lesson, the cards stay 12/13/14/15 in that order, and the following real attempt is the only new attempt row. |
| Rollback | Leave the env var unset. `GameCoach` keeps today’s path. |

### Milestone 4 — Second lesson, 8 + 5

Owner: frontend, learning script in the spec.

| | |
| --- | --- |
| Files | Proposed: `features/pip/lessons/makeTen.ts`, `MakeTen.tsx`, `makeTenCue.json`. |
| Tasks | Ten-frame. Eight dots filled. Two of five dots move into the empty cells on cue `fill`. Three stay outside on cue `left`. Then hand the same four choices back. |
| Estimate | 4–6 days, after milestone 3. |
| Risk | The motion shows 13 so clearly that the child never has to choose. Stop before highlighting the 13 button. The choices stay unlabeled by Pip. |
| Tests | Dot counts: 8 + 2 inside the frame, 3 outside, frame length 10. Cue names `fill` and `left` fire once. |
| Done when | The 8 + 5 miss plays this scene instead of the generic coin slideshow, and 9 + 7 is a normal unaided item. |
| Rollback | Point `math-sprout-1-1` back at the current `Lesson` spec. |

Script:

| Cue | Pip says | Objects |
| --- | --- | --- |
| `look` | “Eight fills the frame up to here.” | Eight dots. Two empty cells. |
| `fill` | “Two more finish the ten.” | Two dots move into the empty cells. |
| `left` | “Three are still outside.” | Three dots stay past the frame. |
| `ask` | “Your turn. How many coins?” | Frame holds. Cards return. |

### Milestone 5 — Access, devices, pilot

Owner: frontend, then a manual device pass.

| | |
| --- | --- |
| Tasks | Keyboard, reduced motion, missing audio, resize, profile switch, rapid taps. Phone and desktop recordings. |
| Estimate | 4–5 days. |
| Risk | A sticky Pip covers a choice on 320×568. The scroll rule above is the fix. |
| Tests | Playwright at the four sizes, reduced motion, and a muted run. |
| Done when | The recordings exist and the flag is still default-off. |
| Rollback | Unset `PIPQUIZ_MOTION_LESSON`. |

## Decisions already made for the build

- The scissors lesson is a dev preview. It is not a catalog activity and not the lesson for 8 + 5.
- Pirate Math `math-sprout-1-1` is the first live adapter. The miss to design for is choice 12.
- Performance asset is `PipArt`, not `pip-mascot.svg`.
- No new npm or NuGet package.
- Voice stays local `af_heart` until a listening review says otherwise.
- Automatic lessons do not spend a hint. Help-before-miss spends one, once.
- No new database columns in the pilot.

## Still open

| Decision | Default if nobody answers |
| --- | --- |
| Which of the three reads ships | Take A, speed 0.88 |
| Whether a future paid voice is worth it | No, until the local take fails the phone check |
| Whether skip and replay counts need a parent report | No in the pilot |
| Exact cue times | The table, then the recorded file |

## Smallest first task

Add `features/pip/lessons/angles.ts` and `angles.test.ts`. Pure geometry from the section above. No component, no audio, no flag. That is the whole first change.

## Implementation prompt

Paste this to start milestone 2 after the geometry test is green.

```text
Build the development-only angle lesson described in
pipquiz.com/ai/specs/Pip teaches through motion/plan.md.
Do not add a catalog activity, a scoring path, a dependency, or a paid voice.

Use PlayCard and a local game channel under src/web/dev/motion, on the
pattern of src/web/dev/focus. The fixture asks “Which angle opens wider?”
with long 20° rays on A and short 65° rays on B. Degrees stay internal.

Extend PipArt with rest, closed, open, wide, round, and smile mouths, and
a one-brow raise. Keep the viewBox and the p/q letters. Do not edit
assets/pip-mascot.svg. Keep the pencil unbent. Lag the eraser by 60ms.
Drive gaze, mouth, captions, and the scissors from one clock. Author the
cue file by hand. Use one local af_heart clip if it is already generated;
otherwise run the silent clock and show a sound button.

Include Yes, No, and Show me. They do not post attempts or hints.
A second miss equalizes the rays and does not loop. Skip, dismiss, hide,
missing audio, and unmount all release the hold.

Geometry rules: endpoints from pivot, length, and direction; fixed arc
radius; rotate a blade with its opposite handle; stretch along the blade
axis only. Tests must show the angle is constant while length changes and
the length is constant while the opening rotates.

Preview controls: jump to peek, reaction, expanded stage, stretch,
rotation, and return; half speed; muted. Verify double-tap, skip mid-word,
replay after mute, resize, and a stale callback.
```

The review question for every milestone: can a child see what changed, say what stayed the same, and answer a new example while Pip never picks the card?
