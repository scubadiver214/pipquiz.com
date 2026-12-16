# Design preview | audit and implementation contract

Baseline 7fa106c, local review 2026-12-15. Lead approves this visual contract for implementation. Product approval and release remain separate.

## Visual evidence

[Home Page 05](https://motivoweb.com/nori/home-page-05/) in Chrome at 390, 768 and 1440. Local full pages and first folds in /tmp/pqnori/ref. The desktop reference has a fine-rule dark header, roughly 1100px hero composition, big left heading with a marker accent, paired actions, right portrait overlapping a rounded inset and crossed moving strips. Mobile stacks the headline and image with ~20px gutters. Computed body DM Sans 16/400, navigation Bricolage Grotesque 15/600, white mobile headline 40/600, section heading 32/600 on mobile, 20/700 card headings, blue #3953e4, heading ink #08081d. Links transition in 300–400ms. Pale icon tiles lead to a two-column grid of side-by-side media and text cards, dark category panel, alternating editorial sections, FAQ and dark footer.

Use the supplied design defaults with deep plum #20183b for hero/nav, white or subtle lavender reading surfaces and purple actions. Keep local Walsheim/Quicksand, Pip, brand art and original activity illustrations. No third-party assets, moving ribbons or marketing claims. Reference screenshots stay outside the source tree. No use of the unrelated Edunex files. Asset licensing review remains with the existing project.

## Ownership and identity route map

All paths relative to src/web/src. Routes retain paths and deep links. Dependency order 00 → 01 → parallel 02–08 → 09 → 10 → 11. Each numbered branch starts from 01. Lead integrates in numeric order.

| Slice | Existing URL or area | Owner and paths |
|---|---|---|
| 01 | query opt-in, layout, primitives | Lead, proxy.ts, server/design.ts, app/layout.tsx, components/nori |
| 02 | shared public, parent, child and play shell | Lead, components/Shell.tsx, components/nori navigation and footer |
| 03 | /, /about, /privacy, /blog, /blog/[slug], /contact | Marketing, app/(marketing) except ActivityCards, features/contact |
| 04 | /#activities, /hub game list | Lead, features/catalog, app/(marketing)/_components/ActivityCards.tsx, features/bonus/bonus.module.css |
| 05 | /account, /account/reports, /account/reports/export, /reports/unsubscribe and pilot /account/focus | Parent, app/(app)/account, app/reports, features/reports, features/auth/Account*, account.module.css, features/children except ActiveChild and PlayAs |
| 06 | /register, /login, /verify, /recover, /reset-password and parent unlock | Lead, other features/auth form files |
| 07 | /hub including ?choose=1, /avatar, /scoreboard, /play/{focus,hands,kindness,logic,math,memory,pencil,sample,shapes,stopgo,story}, /bonus/{pattern-lab,pips-math-puzzle} | Child, app/(app)/{hub,avatar,scoreboard}, features/{hub,avatar,progress}, features/children/PlayAs, play and bonus game outer CSS only |
| 08 | Pip and existing tour | Lead, features/pip presentation CSS, features/tour, features/help |
| Preserved | /star-watch and game internals, /api/[...path] | Existing assessment and game behavior, no API changes |

## Contracts and risks

- Next 16.3.5 App Router, MUI 9, React Query, CSS modules. Keep existing MUI, native semantics and application forms/dialogs. Server components can use await isNori() from @/server/design. CSS Modules use :global(html[data-design="nori"]) .local. Legacy defaults remain. No global geometry reset. Root provider tree stays in place. Shell retains SessionSync, headerSlot, SiteHelp, main#main and footer as siblings for Pip collision measurements. Standard main is centered at 1200px with 16/24/32px gutters. Anonymous homepage gets full width. Use .n-wrap there. Play preserves original main width and gutters.
- Homepage passes start to default import @/features/catalog/Catalog, which owns #activities, categories, filtering and cards. Include #how-it-works and #for-parents. Hub uses the same Catalog with start="/hub" and activities from getHub. Lead wires hub import on integration. No standalone catalog or detail route. /bonus stays independently reachable.
- Session and child state via features/auth/session and features/children/server. Keep API authorization, cookie renewal, parent unlock, verification, report opt-in, per-player persistence and feature flags unchanged. Only development PIPQUIZ_FOCUS_PILOT enables Star Watch. No production baseline CTA. Source of truth for awards and availability is API hub data. Reports use the existing summary, metrics and export. No analytics or schema changes.
- Tests use existing disposable demo shape, parent with Alex (sprout), Sam (scout), local Mailpit. Baseline pnpm lint, pnpm test (186), pnpm build passed. Concurrent pnpm typecheck encountered a missing generated .next/types/routes.js during build, passed serially. Use serial builds. Before captures under /tmp/pqnori/before from local Chrome and local Aspire API. Nested decoration bounds on classic include Pip, bonus art and homepage illustrations. Review actual scrollable controls. Use pnpm test:e2e with local URL overrides. Deployment uses Railway standalone per src/RELEASE.md, no automatic deployment.

### Shared primitives

Use semantic native elements with components/nori/design.css. Example `<Link href="/register" className="n-action">Get started</Link>`. Optional data-variant="secondary" or "quiet", disabled and aria-busy on actions. Use .n-wrap, .n-card, h2.n-title, span.n-tag, label with input.n-field, p.n-message with role=status or alert. Filter groups use .n-tabs and button aria-pressed for in-place filtering. Use existing MUI controls and dialogs for forms and existing interactions. Classes prefixed n- are for preview markup only. Brand/white 6.6:1, strong/white 8.7:1, ink/subtle >14:1, muted/subtle >7:1.
