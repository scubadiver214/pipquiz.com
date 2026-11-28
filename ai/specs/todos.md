# PipQuiz — todos

Open work. Finished planning is phase 0 in [phases.md](phases.md). Do not start a slice until the user asks to build.

The headings below are groups of slices. The phase numbers in [phases.md](phases.md) are the slice numbers.

## First run — platform, then review

Sequential, this working tree. Stop after each slice. Do not start slice 06 until the user asks.

- [x] Contract repair on 2026-11-15: one reward rule, font embedding confirmed, resume the same item, session write rules, account-page ownership
- [x] Slice 01 scaffold, 2026-11-26. Waiting for review.
- [x] Slice 02 design shell, 2026-11-26. Waiting for review.
- [ ] Slice 03 parent auth
- [ ] Slice 04 child profiles
- [ ] Slice 05 play contract

## Left over from slice 02

- [ ] Privacy and contact pages. The footer shows “coming before launch” as plain text, because no slice owns `/privacy` or `/contact`. Give them to a slice before the launch gate.
- [ ] White text on the orange token is 3.28 to 1. That passes AA only for large text, so pills are 19px bold. Slice 18 checks every orange control, and child controls keep large bold text or get a darker orange.
- [ ] Web component tests. Vitest has no config for the `@/` path alias, so `Shell` and the home page have no unit test. Add `vitest.config.ts` with that alias in the first slice that needs a component test.
- [ ] `/login` and `/register` return 404 until slice 03. Every header link and card points at them.
- [ ] Calm mode. The shell turns motion off for `prefers-reduced-motion`. The per-child calm switch arrives with slices 04 and 05.

## The user decided before slice 02

Answered on 2026-11-26. The entry is in [decisions.md](decisions.md).

- [x] Slices 02 and 17 run on Claude Opus 5.5.
- [x] The logo file stays as it is and sits on a white surface.
- [x] Slice 02 starts without waiting for the slice 01 review.

## Phase 1 — scaffold

- [x] Create `pipquiz.com/src` from slice [01](prompts/01-scaffold.md)
- [x] `aspire run` shows API health and a Next page whose logo is `pipquiz-main.png`

## Phase 2 — shell and accounts

- [x] Design shell, slice [02](prompts/02-design-shell.md)
- [ ] Parent auth, including password change, slice [03](prompts/03-parent-auth.md)
  - [ ] Settle who sets the caller IP. Plan section 5 says the Next proxy forwards it. The proxy now relays whatever `x-forwarded-for` the browser sent, which a caller can forge. Slice 03’s write paths allow `route.ts` only for cookie forwarding, so the slice needs that path widened or the IP handled in the API.
  - [ ] The Testcontainers tests run the real migration runner, so a broken migration fails a test and not only `aspire run`.
- [ ] Child profiles, slice [04](prompts/04-child-profiles.md)

## Phase 3 — play contract

- [ ] Session, attempt, star, and content scanner, slice [05](prompts/05-play-contract.md)
- [ ] Hub and daily plan, slice [06](prompts/06-hub-daily.md)

## Phase 4 — activities (parallel after phase 3)

- [ ] Focus Find, slice [07](prompts/07-focus.md)
- [ ] Memory Garden, slice [08](prompts/08-memory.md)
- [ ] Logic Lagoon, slice [09](prompts/09-logic.md)
- [ ] Pirate Math, slice [10](prompts/10-math.md)
- [ ] Kindness Table, slice [11](prompts/11-kindness.md)
- [ ] Story Dock, slice [12](prompts/12-story.md)
- [ ] Pencil Path, Both Hands, Shape Shop, slice [13](prompts/13-pencil-hands-shapes.md)
- [ ] Stop & Go, slice [14](prompts/14-stop-go.md)
- [ ] Mascot reactions, slice [17](prompts/17-mascot-motion.md)

## Phase 5 — household loop

- [ ] Scoreboard, badges, family-stars toggle, slice [15](prompts/15-scoreboard.md)
- [ ] Avatar Studio, cosmetics, and badge grants, slice [16](prompts/16-avatar.md)

## Phase 6 — release gate

- [ ] Responsive and accessibility pass, slice [18](prompts/18-a11y.md)
- [ ] End-to-end demo and production gate, slice [19](prompts/19-e2e-gate.md)

## After the MVP

- [ ] Levels 4 and 5 for every activity (slices ship 3)
- [ ] A certificate after 10 distinct days with a finished daily plan
- [ ] Parent email verification that actually sends mail
- [ ] Password recovery that sends mail
- [ ] Parent export of the household’s data
- [ ] Legal review before any real child uses a public site
- [ ] Membership billing behind `households.plan`
- [ ] A small library of authored stories (still no open chat, no child photos, no generative story about the real child)
- [ ] Original cartoon-style story pages, still not Nimora’s characters
