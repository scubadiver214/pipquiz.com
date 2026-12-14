# Slices 02 and 07 · Character and lessons

## Character

The [interactive companion enhancement](interactive-companion/IMPLEMENTATION.md) adds a local motion controller and bounded gestures around these server-compatible poses.

The signed-in host and in-game coach can render the same decorative `PipAvatar` inside an accessible launcher. Its inputs are `state`, `size` and `reduced`. The brand geometry comes from `public/brand/pip-mascot.svg`. Each inline instance has its own gradient and eye clip identifiers. Layer selectors use `data-part`. Keep the original public asset available for logos and transcript thumbnails.

`pipState.ts` defines all 15 poses. A new requested pose supersedes the previous actor. Only a completed root animation settles a transient pose. Blinks, speech and other layer animations cannot finish an entrance or an exit. Leaving settles to hidden. Reduced motion skips movement, including when a dismissal would normally wait for an animation event. Use `isPipState` at an untyped boundary.

## Lessons

`Lesson` takes a validated `{type, operands}` description, `reduced`, `narration` and an optional `practice` flag. JSON data cannot supply rendered text, an answer, a URL or executable content. The local registry owns the available diagrams and prompts. The API can request only the five arithmetic operations. Each side independently checks the operands.

| Type | Input |
| --- | --- |
| counting | One count from 1 to 20 |
| addition | Two positive whole numbers totaling at most 20 |
| subtraction | Positive whole numbers with a nonnegative result and first number at most 20 |
| multiplication | Two factors from 1 to 6, product at most 30 |
| division | Up to 30 objects, split evenly among 1 to 6 baskets |

For Pirate Math, pass the public coin count and absolute change using the corresponding operation. Leave `practice` off. Children can mark counters one at a time, but they still answer through the game's controls. In standalone practice, turn on `practice` for locally checked answers. `PracticePicker` provides examples for 21 topics and smaller starting quantities for Sprouts. Inputs for shapes and words are bounded indexes into authored lists. No lesson posts an answer, changes scores or retains a transcript.

Play, pause, replay, speed and step navigation use local React state. A new spec resets the player and unmounts the previous timer. Reduced motion starts in manual step mode with animations off. Read aloud starts only on a user gesture when the host allows narration. It needs a browser-provided local English voice. Missing voices leave the written prompt available. Interactive number lines scroll horizontally inside narrow containers. The practice examples are authored in English, use US coins and teach exact division without remainders.

## Files and verification

All web paths below are relative to `src/web/src/features/pip`.

- `PipAvatar.tsx`, `avatar.module.css` and `pipState.ts` implement the layered actor.
- `lessons/lessonSpec.ts`, `practice.ts`, `Lesson.tsx`, `Diagram.tsx`, `Counters.tsx`, `PracticePicker.tsx`, `ReadAloud.tsx` and `lesson.module.css` implement the player and practice library. They depend only on React and browser APIs.
- `pipState.test.ts`, `PipAvatar.test.tsx` and `lessons/lessons.test.tsx` verify transitions, scoped SVG references, reduced motion, strict input rejection, all authored examples and frames, arithmetic, clock angles, distribution, local voice selection and the absence of printed live answers.

From `src/web`, run `pnpm exec vitest run src/features/pip/pipState.test.ts src/features/pip/PipAvatar.test.tsx src/features/pip/lessons`. The 12 tests passed along with focused ESLint and TypeScript checks. The browser suite covers the integrated experience separately. Device voice availability and subjective animation quality still require review on target hardware.

## Guided Pirate Math · December 13, 2026

For the [integration review](INTEGRATION.md), `Lesson.tsx` accepts a local `guided` prop for live counting, addition and subtraction. The validated lesson data still contains only the operation and operands. `GuidedCoins.tsx` uses the existing coin styles, reduced-motion rules and optional local `ReadAloud` control. Practice and ordinary playback remain separate.

Tap each coin to mark it. Addition waits for the first group before showing more coins. Subtraction lets the child remove the ringed coins before counting the rest. The keyboard moves to the next available coin on activation. **Start over** clears the marks. The player waits at every step, never prints a total and invites the child to answer on the game board. Marks live only in this component. There is no saved step or game submission.

`lessons.test.tsx` checks ordering, an empty tray, no printed answer, validation, narration visibility and separate practice playback. The 10 lesson tests, focused ESLint and TypeScript checks passed. An isolated Chrome check at a 320 px viewport with a 165 px lesson column covered keyboard completion, touch reset, reduced motion and overflow for counting, addition up to 20 and subtraction down to an empty tray. Physical devices and screen reader announcements remain unverified.
