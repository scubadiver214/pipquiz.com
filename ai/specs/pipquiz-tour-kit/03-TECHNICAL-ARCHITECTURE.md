# Technical architecture

## Rendering
Evaluate Remotion with React/TypeScript versus an equivalent compatible with the inspected stack. Use existing assets and design tokens; reuse UI components only when safe and deterministic, otherwise create presentation-only versions. Use Playwright for authentic browser capture with seeded demo state, controlled viewport, reproducible interactions and no production credentials. Combine captured gameplay with animated explanatory overlays, Pip character animation and visual storytelling. Keep authoring dependencies isolated from the application runtime. Verify current dependency licensing, compatibility and CI resource requirements before selecting tools.

Make each chapter an independent composition with shared branded components, explicit FPS, resolution, frame counts, audio references and deterministic data. Proposed master: 1920x1080 at 30 fps. Encode a real seekable MP4, optionally WebM and smaller mobile variants. Use FFmpeg or compatible tooling to assemble chapters, normalize audio and optimize progressive playback. Generate poster and captions. Do not rely on a slideshow or runtime-only animation as the final video.

## Audio
Use a consistent friendly, warm, curious, expressive and clear voice for Pip. Optional separate adult narrator for the parent chapter. Target 120–140 words/minute with natural pauses. Verify pronunciation of PipQuiz. Use approved text-to-speech provider or licensed recorded voice, separate audio per chapter, gentle sound cues and licensed background music below narration. Normalize audio, avoid clipping and synchronize visuals to final recorded narration. Generate accurate WebVTT captions and complete transcript; verify text and timing manually. Store provider credentials only in secret management or local authoring environment, never frontend or repository. If unavailable, document missing configuration and provide working generation commands rather than representing mock audio as final.

## Data contract
The chapter manifest is the single source of truth for chapter titles, IDs, descriptions, start times, frame durations, narration, captions, composition and evidence. Derive start times from rendered chapter durations; validate contiguity and total duration. Use relative asset paths adapted to repository conventions. Generate WebVTT chapter tracks and player metadata from this contract. Keep synthetic demo records separate from production. Validate scores and aggregation using actual domain services. No actual email delivery or reward mutation.

## Hosting and performance
Use existing static hosting/CDN where suitable. Serve correct MIME types, HTTP range requests, appropriate cache policies and versioned media URLs. Load poster and player only as needed; set preload to none or metadata on user intent, never download full video on regular page load. Use efficient encoding with MP4 fast start and test slow connections, mobile Safari and Chrome. Provide accessible transcript fallback on failure. Avoid runtime render servers unless justified. Assess bandwidth, storage, render costs and any vendor dependencies.

## Suggested structure (adapt after discovery)
```
video/
  compositions/
  chapters/
  components/
  storyboards/
  narration/
  audio/
  captions/
  demo-data/
  scripts/
  tests/
docs/product-tour/
```
Provide scripts for narration generation, individual/full rendering, caption generation, chapter timing validation, poster generation and asset verification. Keep rendered binaries in suitable artifact storage rather than bloating source control; retain sources, manifests and checksums.
