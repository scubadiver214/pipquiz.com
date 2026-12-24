# Reviewing Pip’s motion lessons

## Angle preview

From `src/web`, run `pnpm demo:motion` and open [the local preview](http://127.0.0.1:5188/). The preview uses a local game event channel. It has no account, catalog entry, or session writes.

1. Choose A. Watch the short blades extend while the hinge and arc stay fixed.
2. At “Did the angle change?” take as long as you like. Yes repeats the stretch slowly. No gets a nod. Show me goes straight to the explanation.
3. Watch one blade pivot. Check that the opening grows and the length stays fixed. The answer buttons return in the same order.
4. Choose A again to compare equal lengths. Use “I’ll try” to return. Choose B, then try the next pair. Its wider angle is on the other side.
5. Start over and choose B immediately. Use “Show me why” for the optional demonstration.

Open **Review animation** to jump to stills, halve the playback rate, mute narration or simulate an unavailable recording. Pause, resume, replay, skip and Escape are also available while watching. Switching tabs pauses the clock until you resume it.

## Teaching in the question library

With the usual local API and database running, start the web app from `src/web` with `pnpm dev`. Open [Pirate Math level 1](http://localhost:3000/play/math?level=1) as a Sprout player on the first question. This route uses normal play sessions. Use a test account.

- Enable Pip, educational hints and instructional animations. For automatic teaching also allow appearances and use a non-quiet preset. Calm mode excludes the pilot. Reduced motion uses labeled stills. Sound needs both Pip audio preferences and the player’s sound setting.
- Choose 12 twice on 8 + 5. The second confirmed miss starts the ten-frame lesson. No extra hint is charged. The two marked coins fill the empty cells and three stay outside. Pip leaves the answer to the player.
- Try “Hint me” before any attempt in a fresh session. This uses the game’s hint once. Replaying a line or the lesson does not submit a score or use another hint. Hint me opens animated teaching with the current recorded clue. Read hint again replays it without another charge.
- Answer correctly. The following 9 + 7 question also has an animated lesson. Use Hint me to see the next ten-frame demonstration. Set `PIPQUIZ_MOTION_LESSON=0` and restart the web service to roll back to the regular coach. The feature is enabled by default in production builds.

Animated teaching reuses visual assistance history only when enabled. For an existing test session compare misses and the first unaided attempt on the following item. Preview replay and skip actions go to the local console only. No new report fields or dialogue storage were added.

All 196 authored items in the game catalog, including the sample game, have a demonstration selected by the activity and the public question data. Pirate Math uses arithmetic operands and expressions, Shape Shop uses the shapes and their rotation, Logic Lagoon uses patterns, jumps and a separate maze, and the remaining activities use relevant strategy examples and their own recorded hints.

Use **Hint me** to watch a teaching lesson in a regular game. **Read hint again** replays the lesson without using another hint. Eligible untimed questions also open a lesson after two confirmed misses. Timed activities offer manual help only, and hold the underlying board while teaching. In signed-in untimed bonus games, Hint me and Read hint again also open an animated teaching example. Calm mode keeps the existing regular coach. Reduced motion presents stills and captions.

The angle and 8 + 5 demonstrations use the manually aligned audio cues from the review. Other questions reuse the existing recorded hint clips with mouth animation timed to speech activity extracted from the actual audio waveform. Word-level caption alignment and physical-device listening review for those recordings remain open. Regenerate the catalog mouth cues with `video/.venv/bin/python video/motion-cues.py` after updating the hint audio.

## Verification and media

Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:motion` from `src/web`. Playwright uses a loopback server on port 5189. Its fixture mounts the real game components with intercepted API responses, including both bonus coaching surfaces. The browser checks save review frames under `.next/motion-playwright` at 320 × 568, 390 × 844, 1024 × 768 and 1280 × 800. From `src/api`, run `dotnet test --filter FullyQualifiedName~ScoringTests`.

From the repository root, with the existing video environment installed, run `video/.venv/bin/python video/motion.py` to regenerate the banks. Review every manually authored word interval and marker after a script or voice change. Each word entry holds the start, end and mouth pose in transcript order. Times are seconds relative to the start of that line. Only the content-hashed MP3s and cue manifests are needed for playback.

With the preview running, `node video/record-motion.mjs` records the preview and its own narration in Chrome. The local review files are [phone](../../../video/work/motion-phone.mp4) and [desktop](../../../video/work/motion-desktop.mp4). The recordings, review stills and auditions live in ignored work directories.

| Take | Local audio | Delivery |
| --- | --- | --- |
| A | [Listen](../../../video/work/motion-A.wav) | Default af_heart at 0.88 |
| B | [Listen](../../../video/work/motion-B.wav) | Brighter at 0.94 |
| C | [Listen](../../../video/work/motion-C.wav) | Slower at 0.81 |

Physical-device review remains open. On a phone speaker, compare intelligibility, warmth after the miss, pacing and fatigue over five repetitions. Check the timing of “opening”, “stretch” and “open”. Ask the learner what stayed the same and what changed before offering the second pair. The reference soundtrack was unavailable for comparison.
