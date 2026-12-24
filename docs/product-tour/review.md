# PipQuiz tour v3 review

[Play the updated film](../../src/web/public/tour/v3/tour.mp4) · [Read the transcript](../../src/web/public/tour/v3/transcript.txt)

The teaching chapter now demonstrates Hint me, the narrated ten-frame lesson and replay/skip controls. The Shape Shop and Pirate Math screenshots were recaptured from the fictional family fixture. This version retains the unchanged chapters from v2. Local verification decoded 6,948 frames at 30 fps (231.60 seconds), checked all 52 caption cues and eight chapters, and verified every delivery checksum. All five browser tour tests passed. Owner listening and visual review remains pending.

# PipQuiz tour v2 review

[Play the film](../../src/web/public/tour/v2/tour.mp4) · [Read the transcript](../../src/web/public/tour/v2/transcript.txt)

The new walkthrough introduces Sprout for ages 7–9 and Scout for ages 10–12. It shows the rotated shadows, the pentagon and the new Pirate Math addition lesson.

Local verification covered 6,837 decoded frames at 30 fps, 227.9 seconds, 52 caption cues and eight chapters. All five player tests passed, including keyboard seeking, resume, mobile transcript access, unavailable media and byte ranges. The release still needs a human review of narration, visuals and captions.

## PipQuiz tour v1 review

Local release candidate reviewed December 13, 2026. The review covers changes in the working tree based on `0644496b15dd978ee5aeb030c141ab00179462f2`. The [checksums](checksums.sha256) identify the script, player metadata and public files. Record the final commit and reviewer before publishing.

[Play the film](../../src/web/public/tour/v1/tour.mp4) · [Read the transcript](../../src/web/public/tour/v1/transcript.txt) · [Check the product claims](feature-inventory.md) · [Reproduce the checks](video-maintenance-guide.md)

## Local acceptance

| Check | Result | Evidence |
| --- | --- | --- |
| Getting started | Pass | At 390 px, a guest followed the tour link to registration. Before verification the tour offered Finish setup and hid the dashboard. After email confirmation, Choose a player led to adding Alex, selecting Play as Alex and opening the hub. A guest can also launch Pattern Lab directly. |
| Play and coaching | Pass | The [fixture](../../src/api/tests/PipQuiz.Api.Tests/Progress/TourTests.cs) used an isolated database and production rules. The Shape Shop retry and the Pirate Math hint produced two stars each and First Math. Browser tests exercised Pip’s clue, lesson and return to play. |
| Saved progress and reports | Pass | Two sessions gave six solved puzzles, seven answers and 86% accuracy. The 30-day report included both sessions. Only Pirate Math fell in the weekly preview. The tour link kept Alex selected and required the parent password to access reports. |
| Privacy | Pass | The recording used fictional data and a recording email sender. Screen samples and public text were checked for identifying details. Browser regression tests sent test mail only to local Mailpit. Playback position stores seconds by version in the browser. No child identifier is required. |
| Movie, narration and captions | Pass | The decoder checked 6,751 frames at 30 fps, 1920 × 1080 H.264, 225.03 seconds, AAC voice in every chapter, peak 0.829 and an embedded subtitle track. All 52 English caption cues matched the transcript and chapter bounds. Samples of the greeting, counting and score explanation were checked by ear. |
| Chapter controls | Pass | Chrome played through all eight chapters at accelerated review speed and reached Replay. Keyboard seeks, previous, next, restart, pause, resume after reload, speed, captions, fullscreen caption handoff, Escape and focus return were exercised. Playback waits for a user action. |
| Small screens and accessibility | Pass | Chrome layouts were checked at 320, 375, 768, 900, 1024 and 1440 px. The dialog had no axe-core WCAG 2 A/AA or 2.1 AA findings at 320 and 1280 px. Playwright WebKit passed playback and chapter seeking at desktop size and in iPhone 15 emulation. Physical device and assistive technology review is separate. |
| Slow or failed media | Pass | With the MP4 request held open, the transcript, closing the player and starting a guest puzzle still worked. An aborted request opened the transcript automatically. Blocked local storage did not prevent use. |
| Loading and game isolation | Pass | The production homepage made zero tour media requests before opening. Chrome transferred about 4.5 KB of deferred player JavaScript on open. The tour was absent during active play. A request for bytes 0–255 returned HTTP 206 and 256 bytes of video/mp4. The fast-start MP4 is 23,772,373 bytes with a one-year immutable cache policy. |
| Rebuild | Pass | Repeating setup and capture and independently regenerating the gameplay narration and chapter reproduced the same SHA-256 digest, `0e8410c26837a030db7f7522132fc5c36aceab3384dff14cc1a053ff56c0be52`. All eight release checksums matched. |
| Regression | Pass | The production build, type check and lint passed. All 215 API tests, 113 web unit tests and 23 Playwright tests passed. The browser suite used the standalone web build, a local API, disposable PostgreSQL and Mailpit. |

## Release gates

| Check | Result | Required evidence |
| --- | --- | --- |
| Family and brand review | Blocked | A product owner should watch at normal speed and approve the locally generated Kokoro voice, original chimes, pronunciation, pacing, caption sync, product claims and artwork rights. |
| Hands-on accessibility | Blocked | Check Safari on a physical iPhone, rotation, mute and volume, native fullscreen and VoiceOver navigation. Verify that a parent can use the controls and read all chapters without relying on the film. |
| Staging and public release | Blocked | After approval, stage the exact web image with its matching assets, verify range responses and both family paths over the public host, and exercise rollback per the [maintenance guide](video-maintenance-guide.md). Record the reviewer and release commit here. No staging or production deployment was performed. |
