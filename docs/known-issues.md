# Known issues ledger

Updated: 2026-12-29

Purpose: keep open bugs/requests visible if the working session is compacted. Fix each item in its own commit and update its status here. Player-reported feedback awaiting consideration is tracked separately in [`docs/player-feedback.md`](player-feedback.md).

## Open

### KI-001 — Hero building spawns tilted/wonky after restart
- **Status:** Fixed
- **Area:** Renderer reset / city scene
- **Evidence:** After restarting a run, a hero building appears leaning/rotated during the Swarm phase.
- **Root cause:** `Game.restart()` creates a fresh `GameSim` but never resets the renderer's `CityScene`; collapsed/rotated building transforms, rubble visibility and `collapsedBuildings` persist from the previous run.
- **Files:** `app/game/render/cityScene.ts`, `app/game/render/renderer.ts`, `app/game/engine.ts`
- **Next step:** Add `CityScene.reset()` restoring building transforms/visibility/rubble/collapsed state, expose renderer reset and call it from `Game.restart()`; add tests.

### KI-002 — Wingmen clump around enemies
- **Status:** Fixed
- **Area:** Wingman AI
- **Evidence:** All three AI wingmen converge on and crowd the same enemy/boss.
- **Root cause:** `WingmanController` steers every wingman straight toward the same chosen target center and stops at the same 4-unit `stopDistance`; there is no targeting spread or flanking/orbit slot around the target.
- **Files:** `app/game/ai.ts`
- **Next step:** Distribute same-tier targets across wingmen and use distinct combat flank slots around the target (spread around the perimeter, orbit/avoid crossing through the target), with tests that wingmen stay separated.

### KI-003 — Boss does not move around
- **Status:** Fixed
- **Area:** Boss movement
- **Evidence:** Once tanks are within the boss stand-off radius, the walker stands still instead of moving around the fight.
- **Root cause:** `BossDirector.moveTowardTanks()` returns as soon as `targetDistance <= aimRadius + 3.5`; there is no tangential/orbit movement at stand-off.
- **Files:** `app/game/systems/bosses.ts`
- **Next step:** Add deterministic orbit/strafe movement around the nearest tank at stand-off (clamped to arena, flips direction at edges) while retaining approach and arena bounds; add tests.

### KI-004 — No visible/accessible pickups on boss and mini-boss phases
- **Status:** Fixed
- **Area:** Boss-phase pickups
- **Evidence:** Boss and mini-boss fights appear to have no pickups.
- **Root cause:** The initial Siege Rocket spawns at the boss start point and can expire/be missed; threshold drops spawn at `boss.x, boss.z` inside the boss footprint. Both are hard to see/reach.
- **Files:** `app/game/state.ts` (boss pickup spawning), `test/unit/sim/bosses.spec.ts`
- **Next step:** Spawn boss-phase Siege Rocket pickups at an accessible offset from the boss toward the nearest/player tank (clamped inside the arena, clear of the boss footprint) and verify phase-start + threshold drops in tests.

### KI-005 — Pickup energy shells are too transparent
- **Status:** Fixed
- **Area:** Pickup visuals
- **Evidence:** Pickup spheres around Rotary/Siege pickups are nearly invisible at opacity `0.03`.
- **Files:** `app/game/render/materials.ts`, `test/unit/render/models.spec.ts`
- **Next step:** Raise `pickupShell` opacity to a visible-but-transparent value (target ~`0.16`) and update the test assertion.

### KI-006 — Rotary/Siege projectiles do not face firing direction
- **Status:** Fixed
- **Area:** Weapon/projectile rendering
- **Evidence:** Rotary shot and Siege Rocket projectiles appear sideways/backwards relative to travel, like a 90-degree rotation error.
- **Root cause:** Projectile snapshots carry no direction; renderer only sets projectile position, and Siege Rocket cone is rotated toward `+Z` instead of the model forward `-Z`.
- **Files:** `app/game/types.ts`, `app/game/state.ts`, `app/game/render/renderer.ts`, `app/game/render/models.ts`
- **Next step:** Include projectile direction/heading in snapshots, rotate projectile objects to travel direction in renderer, and make the rocket model point forward (`-Z`); add tests.

### KI-007 — City buildings and scenery look basic (next phase / stacked PR)
- **Status:** Open / backlog (stacked PR on `feat/mvp`, base `feat/mvp`)
- **Area:** City art/scenery
- **Notes:** Current hero buildings, skyline and props are simple procedural boxes. Chosen candidate is Kenney City Kit (Industrial) CC0 (40 low-poly models, orange/blue palette), with selected GLBs, provenance/credits, palette grading, procedural fallback, road/street polish and bundle-size checks. Deferred until current gameplay bugs are fixed.

### KI-008 — Buildings have no collision
- **Status:** Fixed
- **Area:** Collision / level geometry
- **Evidence:** Tanks could drive straight through hero buildings; enemies also needs to stay out.
- **Root cause:** `CITY_LEVEL.collision.blockers` is empty and `stepTankMovement` only handled circular blockers; hero buildings were visual/destructible geometry only.
- **Files:** `app/game/levels/city.ts`, `app/game/state.ts`, `app/game/systems/movement.ts`, `app/game/systems/collision.ts`, `app/game/systems/swarm.ts`, `app/game/systems/bosses.ts`
- **Fix:** Active hero buildings now act as rectangle blockers for tanks/wingmen, skitters and bosses, removed when destroyed/collapsed. Tanks use SAT box-vs-rect resolution; skitters/bosses steer and slide around building faces. Props remain non-blocking for now.

### KI-010 — Enemies climbing up and down buildings (idea backlog)
- **Status:** Open / future idea
- **Area:** Enemy movement / vertical traversal
- **Notes:** User suggested it might be cool if enemies could climb up and down buildings. Current simulation is 2D ground-plane (x/z) with building footprints blocked; climbing would need vertical wall traversal state, animation/rotation onto facades, drop-off behavior and melee/projectile rules while on walls. Not built yet.

### KI-011 — Enemy movement variety (some flank/circle instead of all beelining) (idea backlog)
- **Status:** Open / future idea
- **Area:** Enemy AI
- **Notes:** User noted not all enemies need to head directly at a player; some can move around. Skitters now pick deterministic left/right detours around buildings and wingmen flank around enemies, but open-space enemy circling/flanking roles are not implemented yet. Potential future skitter/perch archetype variation tied to color/volatility.

### KI-009 — Boss glitches/flicks rapidly between facing directions and targets
- **Status:** Fixed
- **Area:** Boss movement / facing / renderer
- **Evidence:** Screen recording shows the boss rapidly snapping between two headings; when turned to one tank it flicks to another too quickly.
- **Root cause:** Renderer recomputes the nearest living tank every tick and assigns `object.rotation.y` directly (no easing, no target hysteresis). Simulation also reselects the nearest tank every tick for movement and orbit direction can reverse immediately when clamped at arena edges.
- **Files:** `app/game/systems/bosses.ts`, `app/game/render/renderer.ts`, `app/game/types.ts`, `app/game/state.ts`, `app/game/config.ts`
- **Next step:** Keep a sticky boss target with taunt/hold hysteresis, drive boss heading in simulation with bounded angular turn rate and expose heading in snapshots, have renderer use snapshot heading, and debounce orbit direction flips at arena edges; add tests.

## Branch review follow-ups (2026-12-29)

- **Icon attribution / root licences / notices** — Fixed. Game Icons credits now name Lorc, Delapouite, Carl Olsen and sbed with icon titles/source links; added root `LICENSE` + `ASSET-LICENSES.md`; added Umami service credit; notices generator now reads `LICENSE-MIT`/`license-mit`/`license-cc0`/multiple files and regenerated `THIRD-PARTY-NOTICES.md`. 11 build/server-only packages still lack a standalone licence file and use the package.json declaration fallback; revisit if any become browser-shipped.
- **Final boss trade-dress risk** — Fixed. `buildTowerWalker` replaced by original open-frame `buildGantryWalker` (exposed reactor core, cross-braced truss, no facade/windows/roof); guide/how-to-play copy updated to "gantry walker".
- **Per-run randomness + quality** — Fixed. `Game` generates a fresh uint32 seed from browser Web Crypto each run/restart (injectable `seedSource` for tests) and passes active quality into `GameSim`; snapshots expose `seed`/`quality`.
- **Umami invalid URL privacy** — Fixed. Invalid/empty Umami script URLs warn and disable analytics/error reporting instead of falling back to Umami Cloud; privacy copy updated.
- **Minor lifecycle/UI follow-ups** — Fixed: perch spawn jitter, duplicate phase-intro event suppressed, `credits_viewed` tracked on mount, `FxSystem.reset`/camera snap on restart, async `/play` loading unmount guards, keyboard/gamepad pause resume, system reduced-motion initial default, CSP + HSTS headers.

## Recently resolved

- **Entity phasing / mismatched collision shapes** — fixed in `022a469`. Tanks and skitters now use oriented bounding rectangles matching rendered hull/skitter bounds plus separation (tank–tank, tank–skitter, skitter–skitter).
- **Hero building z-fighting** — fixed in `f5a0a76`. Window bands offset from facade planes; roof/vent embedded.
- **Invalid Umami script URL** — fixed in `5b9b25b`. Invalid values warn and fall back to `https://cloud.umami.is/script.js`.
