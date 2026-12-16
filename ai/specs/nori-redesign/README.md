# PipQuiz — professional UI modernization
## Start here
Extract this kit outside the application repository or into a planning directory. Open the existing PipQuiz repository in Codex (or Cursor). Give the lead agent `00-ORCHESTRATOR.md` and access to this entire kit. Do not start from a blank app. This is a design-led refactor, not a WordPress migration.

**Goal:** Make PipQuiz feel like a premium educational platform for parents while keeping the child experience playful, calm and easy to use. Preserve all existing behavior and data.

Reference: https://motivoweb.com/nori/home-page-05/ (Nori by MotivoWeb). This exact page is the sole primary design reference and supersedes the previous kit. Public page structure was verified; rendered typography, colors, animation and responsive behavior were not visually verified. No PipQuiz repository was supplied. Capture and approve reference screenshots before freezing visual tokens. Proposed component names and routes are targets, not claims about existing implementation.

## Execution map
| Wave | Slices | Parallelism |
|---|---|---|
| 0 | 00 audit | serial gate |
| 1 | 01 design system | serial gate |
| 2 | 02 shell, 03 marketing, 04 catalog, 05 parent, 06 onboarding, 07 child, 08 Pip/video | parallel, isolated branches after contract freeze |
| 3 | 09 integration, 10 verification | integration first, then verification |
| 4 | 11 release | serial |

Do not merge independently built global shells. Lead owns composition and integration. If a dependency is missing, report it and keep the existing feature intact. All slices have explicit acceptance criteria. Use the existing stack, package manager, CI and deployment pipeline. No database reset, API rewrite or new LMS.
