# Where the tour fits

PipQuiz is a Next 16 App Router site with React 19, MUI, CSS modules, TanStack Query and pnpm (src/web/package.json). Shell and SiteNav serve marketing, auth, account and play layouts. The two bonus games have separate chrome. The authenticated layout shows ActiveChild. Server pages recheck the parent session (features/auth/session.ts) and pass the selected child's cookie through features/children/server.ts. The browser only calls same-origin /api via app/api/[...path]/route.ts. No tour API or new identity is needed.

The .NET 10 API uses Dapper, PostgreSQL 17 and FluentMigrator. See src/api/PipQuiz.sln, src/apphost.cs, src/README.md, src/RELEASE.md and deploy/railway.md. The web Dockerfile copies public into standalone. There is no repository tour CI job. The test project has isolated PostgreSQL and an in-memory mail recorder. Use it for captures, never an existing household.

## From a click to a family report

ShapesPlay renders choices in features/play/Game.tsx. usePlaySession posts a session, answers with client sequence and choice ID, and posts completion. Play/PlaySessions.cs checks ownership and sequence, scores with server-only Content and Scoring.cs and persists attempts. Duplicate sequences cannot add a turn. A completed level retains its best stars. UnlockGranter records eligible rewards. ProgressEndpoints.Hub sums level bests and lists badges, rendered at (app)/hub. ReportEndpoints requires a verified household in parent mode and household-scoped access. ProgressReport aggregates over date windows, including incorrect answers in the accuracy denominator. Dashboard, Insights and Settings render these data. WeeklyMail uses the previous seven full local days. Email preview and delivery are separate operations.

## Reuse

Use public/brand, src/fonts, theme.ts and features/pip/{PipArt,pipRig}. Keep the existing gameplay experience intact. Playwright can exercise real components with recorded synthetic API responses. Use the local browser for drawing and FFmpeg offline, keeping all authoring work out of the web build.
