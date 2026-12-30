# Player feedback ledger

Updated: 2026-12-30

Purpose: collect player feedback reported through the project owner so it is not lost and can be considered deliberately. Items here are **not** commitments or approved changes unless marked otherwise. Fixes and decisions go through the normal branch/PR workflow and the decisions log.

Statuses: `Open / for consideration`, `Investigating`, `In progress`, `Planned`, `Done`, `Declined`.

| ID | Date | Area | Player feedback (verbatim / near-verbatim) | Current state / notes | Status |
|----|------|------|--------------------------------------------|-----------------------|--------|
| PF-001 | 2026-12-30 | Touch controls | "They would prefer a joystick instead of the buttons." Owner wants to keep the existing buttons as an option. | `TouchControls.vue` currently shows a four-button D-pad (forward/reverse/left/right) plus Fire and Pause; there is no control-scheme setting. Open questions: opt-in setting vs. automatic on tablets, and whether the stick is directional (same four boolean actions) or analog (variable throttle/steering). | Open / for consideration |
| PF-002 | 2026-12-30 | Wingmen AI | "The friendly tanks still seem to clump together around the boss." | Wingmen have target spreading and flank slots around a shared target, but players still see them bunching around bosses. Initial investigation points to approach/target-slot overlap and `combatSlot()` lacking separation (especially at arena edges/buildings and while converging on a boss); needs a focused fix/test. | Investigating |
| PF-003 | 2026-12-30 | Boss pickups | "The minigun doesn't seem to spawn on the boss or mini boss; it should be available in later rounds too as a pickup." | The player says "minigun"; the in-game pickup is the Rotary gun. Boss/mini-boss phases currently spawn Siege Rocket pickups (phase-start and HP threshold drops), not Rotary. Needs a decision on spawning Rotary (and any Siege Rocket balance) during boss phases. | Open / for consideration |
| PF-004 | 2026-12-30 | Weapon balance | "The normal gun's reload is too quick." | The default Cannon currently has `intervalTicks: 20` at 60 Hz (~0.33 s, ~3 shots/s). No balance change made yet; needs a target fire interval and playtest check against the existing swarm/boss timers and score tuning. | Open / for consideration |
| PF-005 | 2026-12-30 | Wingmen movement | "The wingman tanks keep driving into and pushing the player. They should try to not do this." | Wingmen currently have no player-avoidance/separation steering; `resolveTankTankOverlaps()` separates overlapping tank hulls, which can shove the player. Needs wingmen to steer around/keep clear of the player instead of driving into them, without breaking formation/flank behavior. | In progress |
| PF-006 | 2026-12-30 | Boss balance | "The boss has too much health." Owner wants this recorded for consideration only; do not change it yet. | Final boss currently has 9000 HP (mini-boss 3000 HP) in `app/game/levels/city.ts`, with a 90s timer for the boss phase. No balance change made; needs a target HP/duration decision and playtest. | Open / for consideration |
| PF-007 | 2026-12-30 | Pickups / wingmen | "The wingmen should be able to pickup powerups, but then we need more powerups to spawn." | Decision 18 currently restricts pickups to the local human: `updatePickups()` in `app/game/state.ts` only checks the player tank, and wingmen use the default Cannon only. Would need wingman pickup support, AI decisions to seek/collect them, more spawn opportunities in `app/game/config.ts` / `app/game/levels/city.ts`, and a decision on balancing against the player's access. | Open / for consideration |

## Intake notes

- Record feedback in the player's words first, then add current-state notes and links to code/tests.
- Keep the status honest: `Open / for consideration` means not approved. Only move to `Planned`/`Done` when the owner approves the change or a PR ships it.
- Related files: `app/components/game/TouchControls.vue` (PF-001), `app/game/ai.ts` (PF-002/PF-005/PF-007), `app/game/state.ts` and `app/game/config.ts` (PF-003/PF-004/PF-007), `app/game/config.ts` (`weapons.cannon.intervalTicks`, `pickups`), `app/game/systems/collision.ts` (`resolveTankTankOverlaps`, PF-005), `app/game/levels/city.ts` (PF-006/PF-007).
