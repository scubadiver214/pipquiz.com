# PipQuiz plan

Everything for PipQuiz stays in this directory: `/Users/mattmozer/Dev/scubadiver214/Game Dev/pipquiz.com`.

`gretas-game-web` and `gretas-game-api` are reference only. They are a different product. They are not dependencies, not a shared database, and not where PipQuiz plans or code go.

The build plan and the slice prompts:

- [Spec README](./specs/README.md)
- [Plan](./specs/plan.md)
- [Decisions](./specs/decisions.md) — newest entry wins where an older entry disagrees
- [Orchestrator](./specs/prompts/00-orchestrator.md) plus one numbered slice

An earlier kit at `ai/PipQuiz_MVP_Plan/` was merged into `ai/specs/` on 2026-11-15 and is not in the repo. `ai/specs/plan.md` is the contract.

Path note (2026-11-26): `ai/briefs/initial.md` used to live at `ai/prompts/initial.md`. Later game notes live under `assets/kakooma/` and `assets/uzzle/`. There is no `ai/prompts/` folder.

The first implementation run is slices 01 through 05 only. Stop for review after each slice. Do not start slice 06 until asked. The user confirmed the Kidza font embedding and resume-at-the-same-item on 2026-11-15. Models and the session rule are in the newest decision.
