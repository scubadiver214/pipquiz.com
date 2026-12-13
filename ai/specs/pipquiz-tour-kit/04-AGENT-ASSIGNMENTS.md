# Agent assignments and implementation slices

Lead agent owns shared contracts, architecture, integration, review and final acceptance. Give each agent explicit inputs, owned paths, dependencies, expected outputs and tests. No simultaneous edits of shared files. Choose concrete paths after discovery; use isolated worktrees if supported. Agents report evidence, touched files, commands/results, blockers and risks.

| Agent | Responsibility | Owned deliverables |
|---|---|---|
| A Discovery/architecture | inspect repository and validate features | repository assessment, inventory, architecture, data flow |
| B Storyboard/narration | verify claims against A, refine scripts and timings | storyboard, narration, chapter specifications |
| C Video production | render scenes and gameplay, Pip animation, charts | video compositions, visual assets, rendering scripts |
| D Application integration | header and responsive player | navigation, modal/route, chapter controls, CTAs |
| E Audio/accessibility | voice, captions, synchronization and access | audio pipeline, captions, transcript, accessibility checks |
| F Demo data | isolated seeded history and accurate scores | fixtures, capture setup, aggregation assertions |
| G QA/performance | independent verification | E2E tests, rendering validation, browser/performance/privacy reports |

## Slices and dependencies
0. Discovery (A): evidence inventory and architecture; no code edits. Gate: supported claims and dependencies documented.
1. Storyboard and contracts (B + lead; depends 0): finalized narrative, manifest schema, scripts, design and test strategy. Gate: owner approval and frozen interfaces.
2. Rendering proof (C; depends 1): isolated render pipeline, first chapter, poster and playable encoded output. Gate: reproducible render, no runtime bundle penalty.
3. Gameplay/data (F + C; depends 1–2): synthetic sessions and real demonstrations; score-to-dashboard sequence. Gate: expected scores and aggregate metrics verified.
4. Voice and Pip (E + C; depends 2–3): mascot movements, approved audio, synchronized captions and transcript. Gate: intelligible, licensed, verified timing.
5. Remaining chapters and assembly (C + B; depends 3–4): master video, validated chapter manifest, media variants. Gate: full playback and factual review.
6. Player integration (D; depends 1, can prototype while 2–5 proceed): accessible header and player; integrate final manifest/media after 5. Gate: chapter seeking, resume, CTAs, mobile navigation and no autoplay.
7. QA (G; depends 5–6): performance, accessibility, privacy, regression and browser matrix. Gate: all release criteria passed, defects resolved or explicitly accepted.
8. Release (lead; depends 7): deploy integration, media hosting, versioned assets and maintenance guide. Gate: staging smoke test, rollback plan and owner signoff.
