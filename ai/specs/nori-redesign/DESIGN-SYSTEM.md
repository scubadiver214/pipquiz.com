# Shared design contract (proposed; validate in wave 0)
## Visual direction
Use Nori Home Page 05 as inspiration for a prominent editorial hero with paired actions, supporting imagery and callouts, a feature ribbon, category tiles, course-style cards, alternating editorial sections and strong calls to action. Avoid copying theme source, images, exact layouts or commercial assets. Keep PipQuiz logo and mascot; use original or licensed imagery. A professional parent-facing brand, not a corporate course marketplace or a noisy arcade.

## Tokens
These are provisional PipQuiz brand defaults, not sampled Nori colors. Audit reference screenshots and computed styles for font hierarchy, spacing, backgrounds, shape language, card borders, image crops and motion. Record a proposed mapping to PipQuiz purple; obtain lead approval before contract freeze.
| Token | Proposed value / rule |
|---|---|
| brand | #6941C6 purple |
| brand strong | #5332A8 |
| ink | #182230 |
| muted | #475467 |
| background | #FFFFFF |
| subtle surface | #F8F7FC |
| border | #E4E7EC |
| accent surface | #EDE9FE |
| success text | #067647 |
| danger text | #B42318 |
| radius | 8 / 12 / 20 / 28 px |
| spacing | 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96 px |
| max content width | 1200–1280 px |
| body font | existing brand font if suitable; otherwise system sans or licensed locally hosted font |
| type | body 16–18, small 14, H3 24, H2 32–40, hero 40–60 fluid px |

Test actual foreground/background pairs; use at least 4.5:1 normal text, 3:1 large text and essential UI boundaries. Do not rely on color alone. Existing games may retain their internal canvas styling. No global resets that alter game geometry. Scope parent/marketing styles separately from game shell.

## Components
Button variants primary/secondary/quiet; link; section header; container; card; category tile; game card; status pill; progress indicator; form field; modal/drawer; empty/error/loading states; accessible tabs; breadcrumbs. Adapt existing primitives instead of duplicating. Support focus, disabled, pending and error states. Shared component interfaces include accessible name, children, variant, size and native attributes as appropriate. Use semantic links for navigation and buttons for actions.

## Responsive layout
320–639: one column, 16px gutters, collapsible navigation. 640–1023: two-column card grid when space allows, 24px gutters. 1024+: three/four columns as suitable, 32px gutters. Parent dashboard collapses from sidebar to drawer or existing mobile nav. No hover-only interactions. Child controls target 44–48px or larger. Test 320, 390, 768, 1024, 1440 widths.

## Motion
Use existing motion library if present, otherwise CSS. Marketing reveals 180–350ms, opacity and small translation; cards subtle hover lift only for pointer devices. No mandatory scroll hijacking, autoplay sound, cursor effects or infinite decorative animation. Respect prefers-reduced-motion; never delay visible content for animation. Disable nonessential effects during assessments and play.
