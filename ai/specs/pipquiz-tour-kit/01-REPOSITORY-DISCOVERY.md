# Repository discovery

Inspect root README, package manifests, solution/project files, build scripts, routing, deployment configuration, CI/CD, test suites and asset directories. Identify actual frontend/backend stack, authentication and authorization boundaries, data store, existing animation/audio dependencies, design tokens, fonts and accessibility preferences. Do not infer implementation from planning documents alone.

Inventory the header and mobile navigation, registration/login, parent-child ownership, game catalog, representative games, difficulty, game scoring and session lifecycle, persistence, result aggregation, profiles, XP/levels, badges, avatars, unlocks, Pip assets and movement, speech bubbles, hints, conversations, instructional animations, parent dashboard and weekly report opt-in/out.

For each feature record: feature name | status (implemented/partial/absent/unverified) | source file/symbol | observed behavior or test | tour chapter | approved narration claim | blocker. Verify by running the app in isolated development where possible. Never access production records or secrets.

Trace one complete game session: user action → validation → score → save → aggregation → user dashboard → parent dashboard (where available). Identify actual metric definitions, duplicate prevention, persistence and account authorization. Create deterministic fictional sessions using existing rules and validate cumulative scores with tests. Distinguish planned features from live ones.

Deliver a repository map, feature inventory, data flow, recommended render/capture approach, existing reusable components, proposed file paths, dependency and licensing decisions, privacy risks, test strategy and unresolved questions. Gate: every chapter claim must be tied to verified evidence before final narration or recording.
