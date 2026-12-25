# PipQuiz | Hint Me, one math step at a time

Implementation brief for Codex • [Repository](https://github.com/scubadiver214/pipquiz.com) • [Visual reference](https://www.facebook.com/reel/2156102601689517)

## What the child should experience

When a child taps **Hint me**, Pip points to the exact part of their current problem that matters, explains one idea, shows what changes, then invites the child to do the next bit. Preserve the original question, layout, selected work and answer controls. Children can stop as soon as they understand.

The reference starts with a choice between 0.5 and 0.45. It isolates the 4 in 0.45, names its place, brackets digits, marks a missing hundredths position, then shows two equally scaled cups filled to 0.50 and 0.45. The key is the connection between each written mark and a quantity the child can see. Apply that pattern to Pirate Math first. Use Pip, coins and the existing purple instruction area where available. All dialogue and timings below are proposed.

## First playable lesson • 27 + 15

Keep the vertical calculation anchored. Reserve a small row above the tens column for regrouping and a work area beside or below it. Pip looks at the target, then holds still. The child can go straight back to the game after any step.

| Step | What Pip says | What moves and what stays |
|---|---|---|
| 1 · Find | “Start with the ones.” | A rounded outline draws around 7 and 5. A short leader points to a **ones** label. Leave the tens readable. |
| 2 · Connect | “Seven here.” Then “Five more here.” | Highlight 7 as seven gold coins appear in a ten-frame. On “five,” highlight 5 and show five striped coins below. Keep the first seven in place. |
| 3 · Ask | “How many more fit in the top frame?” | Outline the three open spaces. Wait. Let the child tap coins to fill them or choose **Show me**. Offer equivalent keyboard controls. |
| 4 · Move | “Three fit. Two stay here.” | Move exactly three of the five into the empty spaces. On “two,” bracket the two remaining coins. If the child moved some, animate only those still needed. |
| 5 · Regroup | “Ten ones make one ten.” | Enclose the full frame, compress it to one bundle, then move that bundle to the tens column. Set a small 1 above the 2. Label it **1 ten**. Two loose coins remain. |
| 6 · Return | “Two ones are left. How many tens do you have now?” | Show 2 in a temporary ones work cell and point once to the carried 1, the 2 tens and the 1 ten. Leave the tens result blank. Return control to the original choices. |

**A useful retry.** If the child skips the carried ten, trace the bundle back to its frame and ask “Where did this ten go?” Use this only when the submitted choice supports that explanation. Otherwise offer a neutral replay. Never mark a guided tap as a game answer, write 42 into the lesson, highlight the correct choice or submit on behalf of the child.

**A shorter route.** First offer the column cue and **I’ll try** or **Show me more**. Group the next spoken phrases into one uninterrupted demonstration until the frame question. Avoid requiring a Next tap after every sentence. Keep **Replay step**, **Back**, **Sound** and **I’ll try** accessible. On exit, restore focus to the previous answer control or hint trigger. On repeat, offer the most recent unfinished step for this item only.

## Motion direction

- Begin a 150–220 ms outline just ahead of the spoken target. Hold through the phrase. Draw a label leader in roughly 200 ms. Move a group in 350–500 ms with a gentle ease-out. Treat these as tuning values. The audio clock determines the boundary.
- One focal change at a time. Use a pale fill, dark outline and label. Distinguish groups with shape or texture as well as color. Keep every numeral stationary while its objects move. Avoid simultaneous bouncing, sparkles, background movement or competing speech.
- Use the same object identities before and after each move. Never duplicate moving coins. Keep completed work visible until the next relevant change. On a narrow phone, stack the work area below the calculation and dock Pip outside both.
- Display each short caption in full at phrase start. If highlighting spoken words, use measured cue times. Keep the caption visible during a question. Give each static step a plain-language equivalent such as “Seven coins fill seven spaces. Three spaces are empty.”

## Where to integrate

Read the current branch and repository instructions before editing. These findings come from a read-only review of main. Paths below are relative to [src/web/src/features](https://github.com/scubadiver214/pipquiz.com/tree/main/src/web/src/features).

| Current code | Planned change |
|---|---|
| play/PlayCard.tsx and play/useHintAudio.ts | Keep the existing Hint me button, immediate audio preparation on the user gesture, replay path and ordinary hint fallback. |
| pip/lessons/MotionPilot.tsx | Preserve preference checks, calm mode, play state, the request gate, question identity checks and granted hint text. Resolve the math lesson after the hint is granted. Keep the dedicated 8 + 5 makeTen path until parity is tested. |
| pip/lessons/catalogMotion.ts and CatalogScene.tsx | The generic catalog path has one spoken look clip, followed by practice and fold. MathScene uses a single progress value for several diagrams. Add a math-specific sequence and scene for supported cases. Retain existing diagrams for uncovered problems. |
| math/MathPlay.tsx | Extract the vertical Calculation layout and operation ordering into shared helpers. Preserve the square for intermediate results, the question mark, optional coins and Choices. Both game and hint must agree on which operation runs first. |
| pip/lessons/MotionSheet.tsx, lessonSpec.ts and useLessonClock.ts | Reuse the sheet and clock. Inspect beat types, transitions and controls before extending them. Keep pause, seek, speed, mute, audio failure and cancellation coherent. |
| pip/lessons/MakeTen.tsx, tenFrame.ts and makeTenCue.json | Use the existing 8 + 5 treatment as a regression fixture and design baseline. Generalize the movement and cue pattern across operands. |

### Implementation choices

**Use React and SVG with the existing clock first.** SVG can draw brackets, rings, ten-frames, arrows, bundles and masks in one coordinate system. Use a shared grid with stable target IDs such as `calc0.top.ones`, `calc0.bottom.ones` and `calc0.carry.tens`. Repeated digits must resolve by position. Avoid matching rendered text or measuring across unrelated panels. Maintain one accessible reading of the equation since the existing visual sums are aria-hidden.

If a prototype shows that coordinated curved paths and overlapping transformations are hard to maintain, trial [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/) inside the math scene only. Drive a paused timeline from the lesson clock, scope it to the scene and dispose it on unmount. Compare replay accuracy, bundle impact and mobile performance before adding a dependency. Keep math, narration and interaction independent of that choice.

**Build a pure lesson planner.** Proposed files under pip/lessons/math are planMathLesson.ts, mathTargets.ts, MathLessonScene.tsx and mathLesson.test.ts. Match nearby conventions. Inspect actual item fixtures and the server hint source before deciding coverage. Accept the activity, question ID, expression, optional count/change, and granted hint or strategy key. Validate the expression using the game’s permitted operators and ranges. Never evaluate arbitrary strings. Decline unsupported or inconsistent inputs and use the existing hint.

Each step needs a stable ID, target IDs, caption, clip reference or silent duration, named cue offsets, before/after object positions, accessible description, advance rule and optional practice action. Build frames from step state and elapsed clip time. Seeking or replaying must reconstruct the same positions without adding another carry. Keep temporary work separate from scored game state.

**Synchronize speech.** Reuse the voice, speed setting, existing clip tooling and mouth cues. Inspect video/hint-lines.mjs and the speak asset pipeline. Author and review short lines with named markers such as focusSeven, moveThree and showRemainder. The generic recordedLine helper estimates evenly spaced word times and supplies empty markers. Use measured phrase offsets for precise moves, or split the phrase into short clips. When a granted hint suggests a different strategy, honor that hint through the existing path. Never play two narrators. On missing audio, keep the caption and offer manual advance. Cancel every outstanding cue on close, question change, navigation or session switch.

## Rollout in reviewable changes

1. **Prove the interaction.** Capture existing 8 + 5 and ordinary hint behavior. Add 27 + 15 to the motion demo with deterministic step previews. Demonstrate pause mid-transfer, backward seek, reduced motion, silent playback and return to choices. Keep live routing unchanged.
2. **Ship supported addition.** Connect the planner through MotionPilot behind a reversible math-only switch. Start with positive one- and two-digit addition with results under 100. For ones sum below 10, skip bundling. For exactly 10, explicitly show zero ones. For over 10, transfer one ten and preserve the remainder. Verify 8 + 5, 21 + 13, 26 + 14, 27 + 15 and 22 + 22.
3. **Extend by strategy.** For 32 − 17, trade one ten for ten ones before removing seven. For 3 × 4, outline three rows and count four in each. For 12 ÷ 3, deal counters equally into three groups. For 6 + 3 × 4, bracket the multiplication first and carry its intermediate value to the second vertical calculation. Preserve the final blank. Enable each family only with tested matching content.
4. **Recreate the decimal teaching pattern if that skill exists or is added.** Align decimal points. Label 4 tenths and 5 hundredths separately. Show an empty hundredths cell beside 0.5, fade in a zero, and say “Five tenths is fifty hundredths.” Compare the tenths digits first. Fill equal-height cups from the same baseline to 50 and 45 hundredths. Ask “Which holds more?” Keep the correct choice unmarked. Use integer hundredths, preserve display precision and test equality with 0.5 versus 0.50. No new curriculum is required for the initial release.

## Release checks

From src/web use the existing `demo:motion` and `test:motion` scripts with the repository package manager. Extend the lesson tests and relevant end-to-end audio coverage. Record which checks actually ran.

- **Math fidelity** • For every supported addition pair, verify that tens × 10 plus ones conserves the total after regrouping. Test repeated digits, zero remainder, malformed items, missing data and operation order. Unsupported cases retain the existing hint.
- **Timing** • Check every named cue at slow, default and fast speeds. Pause just before the third coin lands. Replay twice. Confirm no drift, double voice, duplicate coin, stuck input or stale annotation.
- **Game integrity** • Double-tap Hint me, replay, close halfway, resume a saved game and change questions while a request is pending. Preserve current hint accounting, missed-answer behavior, feedback, progress and focus. No extra server request for local substeps.
- **Access** • Check 320 px phones, tablet portrait, desktop, keyboard, screen reader, muted audio, blocked playback and reduced motion. Render the settled state of each step for reduced motion. Preserve the current calm-mode and disabled-Pip paths.
- **Regression** • Verify Story Dock progressive hints and another non-math game. Disable the math switch and confirm the original experience returns.
- **Learning check** • Observe whether a child can explain the carried 1 and solve a fresh similar problem independently. If existing analytics permit, compare next-problem unaided success by skill alongside replay and early exits. Avoid collecting child speech or free text.

**Definition of done** • A reviewer can freeze any step and identify the exact digit Pip is discussing, the quantity it represents and what the child should do next. The child can leave at any point and finish the same problem independently.
