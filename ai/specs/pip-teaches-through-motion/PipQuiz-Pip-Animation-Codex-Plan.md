# PipQuiz | Pip teaches through motion

## Codex planning prompt

Work in the existing PipQuiz repository as a senior frontend engineer, character animator, learning designer and audio engineer. Produce a repository-specific implementation plan for a talking, animated Pip who notices a child's choice, shows how the math works, then hands the problem back. Stay in planning mode. Read the code first. Write the plan in the project's usual planning location and summarize it in chat. Leave production code, deployments and paid services untouched during planning.

**Creative reference** [Vimi angle lesson](https://www.facebook.com/reel/1149294114755587). The observed sequence below is sufficient if Facebook is inaccessible. Study the in-app tutor portion. Omit the promotional cutaways, phone frame and footage of the child. Use PipQuiz’s pencil mascot, palette, artwork and original dialogue. The timings are proposed production targets. The reference soundtrack was unavailable for verification.

## 1. Investigate before designing

Read repo instructions and trace one real question from rendering through answer evaluation, feedback, scoring and persistence. Locate Pip's source artwork (look for pip-mascot.svg and pip_screen_character.png), speech bubble, account preferences, audio utilities, active child selection, existing teaching plans, overlay host, motion libraries and tests. Check whether the SVG has separately movable eyes, brows and mouth or embeds a bitmap. Identify any immediate auto-advance that would remove the question mid-lesson.

Return a table of verified paths, symbols, current behavior and proposed changes. Separate missing pieces from verified capabilities. If there is no angle game, plan a development-only lesson preview using the real game shell plus a pilot adapter for one existing game. Identify that game and give its first concrete misconception and demonstration. Avoid a parallel game framework.

## 2. Direct the performance

The reference begins with two answer cards and just the tutor's eyes peeking above the lower edge. After a wrong choice, the tutor rises beside a short progressive caption on a slanted white sheet. The sheet expands and carries the tutor toward the top. A small idea cue appears. The original question recedes while a large diagram takes over. The tutor changes gaze, brows and mouth as the words appear. A highlighted arc on a pair of scissors makes the concept visible.

Translate this into one continuous performance. The child should be able to follow the lesson muted. At every beat specify what the child should look at. When the diagram moves, settle Pip's body and direct the eyes to the moving part. Give Pip a moment to look back at the learner before asking for input.

- **Idle.** Show only Pip's eyes and a little of the pencil above a reserved edge. Keep the purple pq shapes readable. No bouncing loop, chatter or answer hints while the child thinks.
- **Notice.** On an eligible miss, move the pupils toward the selected card in 100–150 ms. Raise one brow, tilt 5 degrees and pause. Use a kind, curious expression. Mark the choice with a soft tint and a visible retry symbol. Never shake the screen.
- **Enter.** Dip 4 px for 80 ms, rise for 320 ms with a small overshoot, settle for 120 ms. Let the eraser follow the body by about 60 ms. Keep the pencil rigid. Stage Pip at the leading edge of a rounded lower sheet with a gently sloped top. Reserve room for two lines beside Pip.
- **Teach.** Over 450–550 ms expand the same sheet upward. Carry the same Pip instance along its edge to the upper left, with no remount, teleport or duplicate bubble. Settle into a clear stage with Pip above, short text in the middle and the diagram below. Give a tiny one-shot glint when Pip has an idea. Keep text horizontal. Leave controls accessible.
- **Speak.** Separate body, eyes, lids, brows, pupils, mouth and tip highlight into named layers. Include rest, closed lips, open, wide, round and smile mouth poses. Plan blink, thinking, explaining, waiting and delighted poses. Use eyes to lead gestures by about 120 ms. Anchor pointing to diagram coordinates. If existing art is flat, specify the minimum layered vector redraw and how to preserve Pip's silhouette and branding.
- **Return.** Fold the sheet back along the same path. Restore the same cards in the same order, including focus. Pip stops speaking and waits. On success give one small nod and a warm smile, then tuck away.

Provide a storyboard with normalized positions and timing for phone portrait and desktop. Test at 320 × 568, 390 × 844, tablet landscape and desktop. Account for safe areas, large type, long captions, small heights and touch targets. Use a scrollable teaching surface if needed. Never obscure the question during retry.

## 3. Specify the first playable lesson

Ask “Which angle opens wider?” Show A with long rays at 20° and B with short rays at 65°. Use the same baseline direction, equally sized cards and equal-radius angle arcs. Keep degree values internal. A is the tempting choice. Treat it as an opportunity to explore length without claiming to know why the child chose it.

Plan this exact original script as the first audition and animation fixture. Times start at the first incorrect selection. Retiming to the recorded speech is expected.

| Target | Pip says | Visible action and cue |
| --- | --- | --- |
| 0–0.6 s | Silence | Notice A and rise. Keep both openings visible. |
| 0.6–3.0 s | “Those lines are long! Let’s look closer.” | Look toward A on “long,” then toward the learner. Reveal each phrase beside Pip. |
| 3.0–5.8 s | “Imagine a pair of scissors.” | Lift the panel. Draw two rounded illustrated blades and handles around one hinge. Pip looks at the hinge before the scissors appear. |
| 5.8–8.8 s | “See this little opening? That’s the angle.” | Trace an amber arc on “opening.” Add a short leader and the label “angle” on the spoken word. Hold briefly. |
| 8.8–12.5 s | “Let’s stretch the blades. Did the angle change?” | Lengthen the blades on “stretch.” Keep the hinge, directions and arc fixed. Pause for the child to predict. |
| After prediction | “The blades got longer. The opening stayed the same.” | Show faint old endpoints alongside new ones. Keep one stationary arc. |
| Next 3 s | “Now watch it open wider.” | Rotate around the hinge on “open.” Sweep the arc from 20° to 65° without changing length. Pip follows the moving tip. |
| Return | “Your turn. Which angle opens wider?” | Fade handles away to reveal the two rays, then restore the original cards. Wait silently. |
| On success | “You found it! B opens wider.” | Trace B’s arc once. Smile, nod, release normal game progression. |

At the prediction, provide “Yes,” “No” and “Show me.” Wait without a countdown. For Yes, repeat the stretch more slowly with the original arc pinned. For No, acknowledge the observation. All paths converge on the same explanation. This interaction never scores. For a second miss on the original problem, align both vertices and baselines, equalize displayed lengths, and let the child compare arcs before retrying. Offer a worked example and an exit. Avoid looping indefinitely.

If correct on the first try, skip remediation and give a brief acknowledgment. Offer an optional “Show me why.” A subsequent check should reverse which side has the larger angle and vary the ray lengths to distinguish understanding from memorizing B. Compute correct answers and spoken labels from the question data.

Specify actual SVG geometry. Derive endpoints from pivot, length and direction. Use a fixed radius for the arc. Rotate each blade and its opposite handle together around the pivot. During stretching, extend only blade geometry along its local axis. Never scale the entire illustration. Include tests showing the angle stays constant during extension and length stays constant during rotation.

## 4. Cast and synchronize Pip's voice

Aim for a close perceptual match in energy, rhythm, clarity and warmth. If the reel audio is accessible, listen before recommending voices. Record observed pace, pitch movement, accent, pause lengths, emotional shifts and emphasis separately from assumptions. If inaudible, say so and use the following provisional direction. Use a licensed stock voice or original performer. Do not extract the reel audio into the product or clone the performer.

> Speak to one curious child sitting beside you. Sound bright, warm and lightly playful. Let “long” sound like something you’ve just noticed together. Soften “look closer.” Give “opening” space. Leave a real pause after the question. Smile on “You found it!” Keep the celebration small enough that the next thought is easy to hear.

Start around 125–145 words per minute for the spoken phrases, with natural variation and extra thinking time outside speech. Avoid baby talk and constant high pitch. Plan three auditions using identical lines and matched loudness. Compare a gentle conversational read, a brighter animated read and a quieter reassuring read. Score intelligibility on a phone, warmth after an error, pacing, fatigue after five repeats and similarity where reference audio is available. Recommend one default and identify the listening decision still needed. Verify available voices, rights, pricing and timing support before naming a vendor. Estimate cost for the pilot and 100 lessons with assumptions and a formula.

Prefer pregenerated, versioned clips for fixed lines. Keep credentials server-side. No child name, answer history, microphone input or live AI call is needed. Describe the asset generation workflow, pronunciation review, audio normalization, caching and replacement when text changes.

Use one playback clock for audio, mouth shapes, captions, gaze and diagram cues. Include a sample manifest with clip ID, text, locale, audio path, duration, word intervals, mouth pose intervals, marker names and actions. Anchor the arc to “opening” and blade rotation to “open.” Use provider timing marks or offline alignment, with manually authored cues for the pilot. Plan for under 100 ms drift on key cues. Close the mouth during silence. Reveal captions by word or phrase with stable line breaks and no layout shift. Expose whole phrases to screen readers. Avoid announcing every word twice.

Define pause, resume, replay line, replay lesson, mute, skip and dismiss behavior. Muting preserves visual timing. Blocked autoplay or failed audio starts an equivalent silent timeline with captions and a sound control. Pause on tab hide and resume from the same point on user action. Cancel stale cues on navigation, question change or profile switch.

## 5. Integrate with PipQuiz

Provide a state diagram, event contracts in the repository's language and pseudocode for the lesson controller, character rig, diagram renderer, audio clock and game adapter. Show ownership of input, focus and scoring at each transition. Use existing libraries where practical. Compare a layered SVG approach with one viable alternative, including art effort and bundle cost. Recommend one.

- Trigger from a verified game event or “Help me.” Suppress random Pip check-ins during teaching. Respect Pip disabled, sound preferences and reduced motion. Keep assessment and baseline sessions free of coaching. Do not start a lesson just because a child is thinking slowly.
- Preserve the game's scoring rules. One answer event has one owner. Replays, prediction taps, repeat clicks and animation callbacks cannot grant rewards or duplicate attempts. Distinguish assisted success from first-try success where supported. Prevent unintended auto-advance during teaching and release the hold on every exit, including errors.
- For reduced motion use still poses, caption changes and labeled before/after diagrams. Include keyboard controls, visible focus, meaningful diagram descriptions and signals independent of color. Keep a text-only explanation available.
- Use a feature flag and existing privacy-conscious metrics if available. Identify how to compare unaided follow-up correctness, retries, skips and replay use. Avoid storing dialogue or creating child tracking solely for this feature.

## 6. Return an executable roadmap

Structure the plan into dependency-ordered slices. For each name real files, owner discipline, tasks, estimates, risks, test commands, acceptance criteria and rollback. Label proposed paths clearly. Include these milestones.

1. Repo map, layered art audit, three voice auditions and a six-frame storyboard.
2. Isolated playable angle lesson with the actual Pip artwork, one timed voice track, prediction, retry and replay. Make this reviewable before generalizing.
3. Connect one real game, preferences, assessment exclusions, scoring and cancellation.
4. Prove reuse with a second lesson. For example, teach 8 + 5 by moving two dots into the empty spaces of a ten-frame and leaving three outside. Show the script, object movements and cue names.
5. Accessibility, performance, device testing, pilot rollout and rollback.

Include a deterministic preview that can jump to each beat, slow playback and simulate muted or missing audio. Specify visual snapshots at peek, reaction, expanded stage, stretch, rotation and return. Test rapid double taps, skipping mid-word, replay after mute, resizing, profile changes and stale callbacks. Require a short screen recording with audio on phone and desktop for implementation review.

Finish with the smallest first implementation task, proposed change list and a ready-to-paste Codex implementation prompt for the playable angle lesson. State any unresolved decisions and sensible defaults. The key review question is whether a child can see exactly what changed, explain what stayed the same and solve a fresh example without Pip choosing for them.
