# Testing and release gates

## Automated checks
- Manifest IDs unique, durations positive, frame counts consistent, timestamps contiguous and in video bounds. Final duration matches encoded media within a frame or documented codec tolerance.
- Caption cues ordered, valid, nonnegative, synchronized and within duration; transcript exists.
- Deterministic demo sessions reproduce expected scoring, persistence and aggregate metrics. No production endpoint writes, personal records, actual reward grants or email sends.
- Header opens tour for guest and permitted authenticated users; mobile menu equivalent; keyboard access and focus restored on exit.
- Selecting each chapter seeks to correct timestamp; active chapter updates on playback/seek; previous/next, pause, resume, replay and end behavior correct.
- Resume is local or uses existing approved preference storage, scoped appropriately; no new tracking identifiers.
- Parent CTA obeys auth and ownership; guests get appropriate registration/game links.
- Media failure displays fallback transcript; slow connection does not block main application.
- Existing tests and builds pass; inspect production bundle changes, initial network requests and media range support.

## Manual review
- Desktop/mobile browsers including Safari and Chrome; small screen, tablet, keyboard-only and screen reader.
- Verify captions, volume, mute, playback speed and fullscreen where supported; graceful fallback when native platform restrictions apply.
- No autoplay audio, flashing, distracting cuts or motion covering important UI. Use comfortable pace and readable overlays. Reduced-motion preference applies to player interface; provide transcript/static alternative for video motion.
- Review every product claim with feature inventory. Validate gameplay, aggregate results, rewards and parent reporting against real implementation. Omit absent functionality.
- Review audio for natural delivery, pronunciation, clipping, balance and licenses; verify caption sync by watching.
- Check public demo assets and recordings contain no real child information, secrets or emails.
- Assess accessibility, deployment performance, rollback and regeneration reproducibility.

## Completion criteria
Actual playable narrated video accessible from header without mandatory login; independently seekable chapters; accurate real gameplay and results; verified Pip behavior; truthful parent features; captions/transcript; no impact on active gameplay or normal load performance; independently regenerable chapters; versioned sources; working deployment and documentation. Record each criterion as pass/fail/blocked with evidence. Never mark incomplete external narration or unimplemented product functionality as done.
