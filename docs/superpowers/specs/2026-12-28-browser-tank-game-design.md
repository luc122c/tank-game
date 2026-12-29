# Browser Tank Game — Design Specification

**Working title:** none chosen yet. Internal placeholder only: **Project `tank-game`** (from the repository folder). Do not use "City Run", "Tank Rodeo", "Tank! Tank! Tank!" or any clone-style name.
**Date:** 2026-12-28
**Status:** Draft awaiting final user approval (builder-checked 2026-12-28; user is reviewing)
**Research pack:** `/research/` (see `research/README.md`)

## 1. Summary

This is a small, free, English-language browser game for desktop and mobile, built with Nuxt/Vue and Three.js. It is an original PvE arcade tank game inspired by the feel of *Tank! Tank! Tank!* (Namco Bandai, 2009), with its own name, world, characters, art, audio and interface.

The player commands a tank alongside **three AI wingmen (a four-tank squad)** in one compact city-block arena and plays a single run of three phases:

**destroy a 100-robot swarm → defeat a mini-boss → defeat the boss.**

A run lasts about three to four minutes. Controls are deliberately arcade-close: forward, reverse, left, right and Fire. The cannon auto-aims vertically and locks onto enemies in a narrow central field; the player lines targets up by driving and steering the tank. The game is quick to learn, readable on a phone, and centred on positioning, weapon pickups, and large-scale city destruction.

## 2. Intent and why

- Capture the arcade original's pick-up-and-play draw: a four-tank PvE squad (one human + three AI wingmen), simple controls, a visible quota, constant shooting, a giant monster, and city blocks coming down.
- Fit a complete, satisfying run into a few minutes on a phone or desktop browser.
- Avoid the problems reviewers identified in the Wii U port: sluggish tanks, unreliable target selection with no way to influence it, repetitive mission grinds, and content stretched too thin.
- Make everything original and openly licensed so the game and its assets can be hosted, reused, remixed and republished with credit.

## 3. Goals, first-release boundaries and future directions

### Goals

- One complete city-level run with a clear start, three escalating phases, win/lose results and instant retry.
- Five-action arcade controls that feel consistent on touch, keyboard and gamepad.
- Automatic lock-on in a narrow central field that is easy to read and rarely frustrating.
- Convincing city destruction: collapsing hero buildings, breakable street props, craters, dust, debris and explosions.
- Distinct, original tank, robots and boss with a bright arcade look.
- Local personal scores, best score and settings that persist across reloads without a backend. (Full offline/PWA play is not required; see §6.6.)
- A lightweight local player profile: pick a callsign from a preset list of generic names and pick one of the original preset avatars; both show in the HUD and local results. Free-text names and photo/camera avatars are future options, not built now.
- A static-buildable Nuxt site with `/`, `/play`, `/how-to-play`, `/credits`, `/licences` and `/privacy`.
- Full provenance for every library and asset, with credits and licences generated from one manifest.
- Privacy-friendly, **self-hosted** analytics (aggregate traffic + game-funnel events, no personal data) and error reporting (scrubbed client exceptions with readable stack traces), running on the owner's Kubernetes cluster without becoming a dependency of gameplay.

### Not built in the first release — future directions kept open

These are explicitly **not scheduled or planned yet**, but the architecture must not shut them out. Section 8.10 lists the cheap extension seams that keep them possible without implementing them now.

- **More levels and themes:** later levels such as ruins, industrial complex, harbour and others. A level should be a data package the game can load, not a rewrite of the engine.
- **Online co-op with drop-in/drop-out seats (Rocket League-style):** the PvE squad is already four tanks in the MVP (one local human + three AI wingmen). A future online mode could let friends join by sharing a room code and take over an AI wingman's live tank mid-run; if a remote player leaves or disconnects, the AI controller takes that seat back over and the run continues. AI fills every seat that has no human. No networking, lobby, room-code or seat-handover system is built in the first release.
- **PVP and Team PvP:** later rule sets using the same tank, controls, arena and destruction systems. No mode-select UI, teams or networking are built now.
- **Shared/online leaderboards**, optional accounts, cloud saves and a backend. The first release only records personal scores locally.
- **Free-text custom display names:** the first release uses a picker of preset generic callsigns; letting players type their own name comes later. The future feature needs validation, length limits, Unicode/text-normalisation, profanity filtering and moderation rules (especially before shared leaderboards or online play), so the profile model uses a name union that can add a `custom` variant without a schema rewrite.
- **Photo/camera avatars:** the arcade original lets players photograph themselves for an in-game avatar. We will not build camera capture, photo upload, storage or moderation now, but keep a profile/avatar seam so an original camera-avatar feature can be added later without reworking the player profile, HUD or results. Do not use the reference's "NamCam" name, frame designs or visual presentation.
- **Jev / ML-based wingman personalities:** user asked about Jev models (TypeSafe AI structured-decision models) and WebGPU for AI. The MVP wingmen stay deterministic, rule-based CPU logic; no ML/Jev in the real-time loop. A future optional experiment could use Jev for low-frequency wingman "personality" choices (e.g. formation/target preference) with rule-based fallback, offline behavior, reviewed weights/licences and no player data sent. Not an MVP requirement.
- **Other optional ideas:** extra tanks/garages, upgrades or unlock systems, more weapons, controller vibration, PWA/offline install. None are required or blocked by the design.
- **Gamepad vibration, motion controls, gyro aiming and forced orientation lock** remain optional nice-to-haves, not hard requirements.

### Anti-goals (things that would make the first release or future options worse)

- Copying or closely imitating *Tank! Tank! Tank!* (or any other game): no use of its name, triple-word title pattern, logo, characters, enemy designs, weapons, UI, audio, music, art, cabinet trade dress, photo-avatar mechanic or other protected expression. No names like "City Run"; no "inspired by" branding that suggests affiliation or endorsement.
- Manual aiming, twin-stick aiming or a target-switch button in the first release.
- Any asset or library with unclear provenance, or a licence that forbids hosting/republishing raw assets (NC, ND, QAL-style no-redistribution, standard stock licences).
- A full physics/voxel destructible city, open world, or long grind in the first release.
- Hard-coding the first release to one level, one local-human seat (plus the three AI wingmen), one mode, Vue/DOM/Three.js or localStorage in the simulation core, in a way that would make future levels, modes, online sessions or leaderboards require a rewrite.
- Requiring a gameplay backend, account or service worker for the local offline PvE first release, or letting future online features block local play.
- Third-party cloud analytics/error SaaS trackers, session replay/recording, advertising pixels, or sending profile callsigns, avatars, scores, raw inputs or other personal data to observability services. Analytics/error endpoints being blocked or down must never break the game.
- Committing cluster secrets, admin passwords or source-map upload tokens to the repository or baking them into client-visible config.

## 4. Locked decisions

| Area | Decision |
|------|----------|
| Modes | Build **PVE only** now. PVP, Team PvP and online co-op (room code with AI filling empty seats) are future directions kept open by the mode/participant seams in §8.10 — not implemented or scheduled yet. |
| Squad (MVP) | **Four tanks: the local human player + three AI wingmen.** AI wingmen are in the MVP, not future-only. They use the same tank, movement, auto-aim and damage rules through per-participant commands; friendly fire is off; they count toward objectives and score. Future online co-op can replace any AI seat with a remote human. |
| Level | Build one small, defined area: a **city** block. More themes/levels (ruins, industrial complex, etc.) are future data packages, not engine rewrites; see §8.10. |
| Run structure | **100-enemy swarm → mini-boss → boss**, in one arena, in sequence. |
| Controls | **Forward, reverse, left, right, Fire.** No manual aim. Left/right steer; up/down drive along the hull heading. |
| Aiming | Cannon pitches up/down automatically and locks only onto enemies inside a narrow central lock corridor. No target cycling. |
| Language | English for every player-facing string. |
| Platform | Modern desktop and mobile browsers; touch, keyboard and gamepad. |
| Site/engine | **Nuxt (Vue 3)** for pages/shell; **Three.js** for the game; game loop in plain TypeScript outside Vue reactivity. |
| Renderer | **WebGPU-first** using Three.js `WebGPURenderer` (`three/webgpu`) with its automatic **WebGL 2 fallback** (confirmed 2026-12-28). Built-in materials/TSL-compatible features only — no `ShaderMaterial`, `onBeforeCompile`, or WebGL-only `EffectComposer`. Both backends tested before release. |
| Hosting | **Self-hosted on the owner's Kubernetes cluster.** Static Nuxt build served by a small web container; no gameplay backend. Auxiliary self-hosted analytics and error-tracking services run in the cluster (see §8.11). |
| Analytics | Confirmed 2026-12-28: self-hosted, cookie-free **Umami** (MIT; app + shared PostgreSQL) with allowlisted page and game-funnel events and no personal data. No third-party ad/analytics network. |
| Error logging | Confirmed 2026-12-28: self-hosted **GlitchTip** (MIT; Sentry-SDK compatible; app + shared PostgreSQL) receiving scrubbed browser errors from `@sentry/vue` (MIT) with source maps for readable stack traces. No Sentry cloud service or account. |
| Privacy | Public `/privacy` page explaining local profile/scores, aggregate analytics and scrubbed error reports; no accounts and no personal data sent. No "GDPR compliant" claims are made. |
| Scores | Local personal scores/settings via VueUse localStorage behind a typed repository. No backend or shared leaderboard now; both are future extensions of the repository boundary (§8.6, §8.10). |
| Testing | **Vitest + `@nuxt/test-utils`**, with unit, Nuxt and optional e2e projects. |
| Licences | Code **MIT**; our original assets **CC BY 4.0**; third-party assets **CC0, CC BY 4.0 or CC BY 3.0**; CC BY-SA only as a deliberate exception. Hosting/republishing raw assets must be allowed. |
| Pages | Dedicated **`/credits`** and **`/licences`** pages, organised by category and generated from one manifest. |
| Player profile | Local-only: pick a generic callsign from a preset list + pick one of the original preset avatars. Free-text custom names and photo/camera avatars are future options, not built now. |

## 5. Approaches considered

### Application architecture

- **Chosen: Nuxt/Vue shell + client-only Three.js game.** Nuxt provides file-based pages, layouts, head/meta, static generation and a clean home for credits/licences. Vue renders menus, HUD overlays and results. Three.js owns the 3D scene and loop. The game is plain TypeScript, so it stays fast, testable and independent of Vue.
- Rejected: putting the whole game inside a reactive Vue component. Per-frame entity updates would fight Vue reactivity and be harder to unit test.
- Rejected: a plain Vite SPA. It would work, but loses the page-based routing/static-site structure the user asked for in Nuxt.

### Controls and aiming

- **Chosen: arcade auto-aim.** Four movement directions plus Fire; automatic lock in a narrow central field. It is closest to the original and the simplest on touch.
- Rejected: assisted twin-stick aiming (left stick steer, right stick/drag aim, fire). More manual control, but not the arcade feel the user wants and adds a second aiming input on phones.

### Local score storage

- **Chosen: VueUse `useLocalStorage` behind a `ScoreRepository`.** Small, reactive, MIT-licensed, SSR-safe, and enough for top scores and settings.
- Rejected for now: Pinia + persistence (overkill for a handful of values) and Nuxt `useState` alone (reactive but not persistent; would still need localStorage plumbing).
- Deferred: remote/shared leaderboard repository and backend. The interface and stable run identifiers are designed now so they can be added later.

### Future levels, modes and multiplayer

- **Chosen for now:** implement only the city level, the city PVE run, the four-tank squad (one local human + three AI wingmen) and local scores.
- **Kept open:** levels, game modes, participant slots, per-participant inputs, deterministic simulation and a repository boundary make later levels, PvP/Team PvP, room-code online co-op (remote humans replacing AI seats; AI filling any remaining seats) and shared leaderboards addable without rewriting the first release. Those extra modes/network features are not designed or built yet (see §8.10); AI wingmen themselves are in the MVP.

### Asset licensing

- **Chosen: CC0 + CC BY pool.** Code MIT; original assets CC BY 4.0; third-party files CC0, CC BY 4.0 or CC BY 3.0. Credit is given and all sources are recorded.
- Rejected: strict CC0-only (user found it too restrictive) and custom stock/model licences that forbid republishing raw assets.

## 6. Player experience

### 6.1 Screen and route flow

```text
/ (landing: Play, How to Play, best local score, Credits, Licences)
  └─ /play
       Loading → Start overlay → Run
                                 ├─ Swarm phase (intro card → 100 kills)
                                 ├─ Mini-boss phase (intro card → defeat)
                                 └─ Boss phase (intro card → defeat or timer out)
                                         └─ Results (score, personal best, Retry / Home)
       Pause overlay (Resume, Restart, Settings, Quit)
```

- `/how-to-play`, `/credits` and `/licences` are normal content pages linked from the landing page, header/footer and start/results overlays.
- The game never reloads the page between phases or after retry.
- English copy throughout. Tone: light arcade action; no story campaign.

### 6.2 Screen framing and camera

- **Landscape stage (confirmed 2026-12-28):** gameplay is framed in landscape. On desktop it fills the available landscape game viewport inside the site shell; on phones it plays in landscape orientation, using the full viewport with safe-area insets. If a touch device is held upright, gameplay auto-pauses behind a clear "Rotate your device to landscape" overlay; after rotating back, it stays safely paused until the player taps Resume (no auto-resume, no portrait gameplay mode). The camera/HUD are tuned for a 16:9–20:9 viewport; the wide view still keeps the lock corridor as a narrow central field. Touch controls sit at the bottom-left (D-pad) and bottom-right (Fire).
- Third-person chase camera behind and above the tank, looking forward down the arena. Tank occupies the lower centre; enemies fill the middle/upper area; the lock corridor runs down the centre of the screen.
- Camera follows the tank's heading with smoothing; it never needs manual control. Small shake on firing/hits/collapses (reduced by the Reduced Motion setting).
- Baseline field of view and camera distance are tuning values; the tank must stay clearly visible while tall enemies and rooftop targets remain readable.

### 6.3 Arena

- One walled city block built around a wide intersection: flat drivable ground, roughly 60 m wide × 50 m deep (starting value).
- Visible boundary of concrete barricades, stalled generic vehicles/props, rubble and fencing, backed by an invisible collision limit. The player cannot leave the block.
- Dense skyline beyond the playable space for atmosphere: generic towers, shopfront shapes, water towers and signs created for this game; no real brands or readable third-party logos.
- **Destructible hero pieces:** two or three tower/set-piece buildings at the arena edges, plus breakable street props (barriers, crates, signs, generic cars/props as assets allow). The central battle floor remains open; collapses change the skyline and add clutter at the edges without blocking the fight.
- Clear visual language for where players can drive; no hidden holes or maze-like geometry.

### 6.4 Controls (locked)

| Action | Keyboard | Gamepad | Touch |
|--------|----------|---------|-------|
| Forward | `W` / `↑` | Left stick up / D-pad up | Up segment of the left D-pad |
| Reverse | `S` / `↓` | Left stick down / D-pad down | Down segment |
| Left (steer) | `A` / `←` | Left stick left / D-pad left | Left segment |
| Right (steer) | `D` / `→` | Left stick right / D-pad right | Right segment |
| Fire (hold) | `Space` / `J` / mouse button | `A` or right trigger | Large right-hand Fire button |
| Pause | `Esc` / `P` | Start / Menu | Small pause button |

- Up/down drive forward/reverse along the hull heading; left/right steer the tank; the camera follows. No strafing.
- Touch layout: four-way pad at bottom-left, large Fire button at bottom-right. Nothing on the right-hand side aims or drags. Only one touch at a time per control is needed; diagonal input (e.g. forward + right) is supported.
- One shared input layer converts all devices into the same five actions plus pause. Control hints swap to the last-used device.
- Tank handling must be snappy: fast enough to dodge telegraphed attacks and line up targets, unlike the slow Wii U turning criticised in research. Initial targets: forward speed ~8 m/s, reverse ~5 m/s, turn rate ~90°/s (tuning values).
- Pause happens automatically when the tab loses visibility or window focus. A pause overlay offers Resume, Restart, Settings and Quit.

### 6.5 Auto-aim and lock-on

- **Lock corridor:** every squad tank has its own narrow forward vertical corridor (same half-angle, range and rules), projected into the 3D scene. The player's corridor is visibly marked by a light bracket/reticle; AI wingmen use the same rule internally for their own lock.
- **Eligibility:** an enemy can be locked by a tank only if its aim point lies inside that tank's corridor and within range. Enemies outside it are ignored even if closer to the tank. This is what makes driving and steering select targets.
- **Selection:** among eligible targets, prefer the one nearest the corridor centre. Keep the current target while it stays eligible (sticky lock) to avoid flicker. Mini-bosses and bosses have larger aim spheres so they can be locked when most of their body or weak area is in the corridor.
- **Aim:** the turret automatically traverses and pitches to the locked aim point, including upwards to perched drones and tall bosses. With no lock, it returns to neutral forward aim and shots travel straight ahead.
- **Fire:** holding Fire fires at the current weapon's cadence. There is no auto-fire and no target-switch input.
- **Feedback:** the reticle snaps/locks and changes colour, with a short lock beep; the player must be able to tell whether a target is locked before shooting.
- Corridor width, range and lock stickiness are tuning values. The lock logic is deterministic and unit-tested.

### 6.5b AI wingmen — the four-tank MVP squad

- **Roster:** the local human player (`p0`) plus three AI wingmen (`p1`, `p2`, `p3`) with working callsigns **Alpha, Bravo, Charlie**. All four start in the arena on distinct `allyStarts` positions near `tankStart` (behind/beside the player) and use the same tank, movement, collision, HP, weapon and central-corridor auto-aim rules. Friendly fire is disabled.
- **Deterministic rule-based controller (no ML in the MVP):** the AI driver is a plain-TS `WingmanController` inside the simulation core; it runs cheaply on the CPU and does not use WebGPU, Jev or any external model/API. (Jev is only a future optional experiment, see §3.) It reads the current simulation snapshot, uses the simulation's `SeededRng`, and emits the same `InputCommand` (`forward, reverse, left, right, fire`) the human input adapter emits. The player supplies only `p0`'s command to `step()`; the sim fills commands for AI participants that were not externally supplied. No hidden stat boosts: wingmen use the default **Cannon** only (no pickup weapons/ammo) and cannot collect pickups (pickup collisions apply only to the local human).
- **Behaviour loop:** each wingman chooses a priority enemy (active boss > marked volatile > nearest reachable enemy), steers its hull to bring that aim point inside its own narrow lock corridor and holds Fire while locked. With no target it returns toward its role-relative formation slot near the player (left, right, rear-centre; lanes spread to avoid stacking). It avoids arena edges/blockers and steers out of current telegraphed danger zones (landing circles, shockwave rings, sweep sides) when a safe direction exists. It does not deliberately park in the player's firing line.
- **Contribution and fairness:** wingman kills and boss damage count toward the 100-robot quota, boss HP and shared run score; wingmen can trigger Volatile chain reactions and can be hit by enemies. Special-weapon pickups remain for the player. AI respawns take 5 seconds with no phase-timer penalty and are tracked as `allyDeaths`, separate from the player's `deaths`. All four tanks are healed/reset between phases.
- **Helpful but not carrying:** initial tuning (in config) gives wingmen a short decision latency, limited re-target frequency and slight steering hesitation so the human still has the biggest impact. Their effectiveness must be playtested; tune reaction/hesitation/formation values rather than changing tank stats (or adjust boss HP if needed).
- **HUD:** the player sees three compact ally chips (Alpha/Bravo/Charlie, HP bar or "Respawning 3s") alongside their own larger HP/weapon panel. Results may show per-tank kills and `allyDeaths` as secondary team stats; the saved score/best logic remains one shared team score per run.

### 6.6 Phases and rules

All numeric values below are **initial tuning values**, stored in a central config module, not hardcoded into logic. They should be adjusted through playtesting.

**Run-wide rules**

- Three phases play in sequence in the same arena with no reload. Each phase opens with a short **blocking** title card (~1 second, not skippable): gameplay, spawns and the phase timer are frozen while it shows. The card displays the phase name, then the phase timer starts at full and play resumes. This `phase-intro` state is part of the state machine and is covered by tests.
- If a phase timer reaches zero, the run ends immediately in "Run Over" and results are shown. Clearing the boss before its timer expires wins the run.
- Unused time when a phase is cleared converts to bonus points (starting value: 10 points per second).
- **Tank health (all four tanks):** 100 HP. Enemy attacks and collisions deal damage. A short invulnerability window follows each hit. Friendly fire is off: player and wingman shots/explosions never damage each other.
- **Player destruction and respawn:** at 0 HP the local player's tank explodes and respawns at its start position after 2 seconds with full HP. Respawning costs 5 seconds on the current phase timer and adds one death to the player results. Respawns are unlimited, but a timer can still expire during the penalty/respawn. Weapon pickups are lost on death; the tank returns to the default cannon.
- **Wingman destruction and respawn:** an AI wingman at 0 HP is knocked out and respawns automatically after 5 seconds (300 ticks) at its squad start position with full HP, default Cannon and a short respawn invulnerability. AI respawns do **not** penalize the phase timer and do not increment the player's `deaths`; track `allyDeaths` separately for stats. Wingmen do not use special-weapon pickups.
- **Between phases:** when a phase is cleared, leftover enemies/projectiles/pickups are removed, all four tanks are restored to full HP, reset to default Cannon and placed back at their start positions/headings for the next blocking title card. This gives every phase a clean, fair start without carrying a nearly-dead tank or stale projectiles into the next intro.
- **Offline scope:** "local" means data persists in the browser with no server; the site still needs to be loaded from a host. Full offline/PWA play (service worker precaching the game bundle) is **not** in the first release and adds no service-worker or cache-versioning infrastructure.
- All damage, hitboxes, timer, scoring and phase logic are plain simulation code with no Three.js dependency.

**Scoring (initial config values; no combos or multipliers in the first release)**

| Event | Points |
|-------|--------|
| Skitter/Perch drone destroyed | 10 |
| Volatile drone destroyed (its own kill) | 25 |
| Chain-reaction kills caused by a Volatile explosion | Normal kill points for each victim (10 or 25) |
| Street prop destroyed | 5 |
| Hero building collapsed | 200 |
| Mini-boss defeated | 1,000 |
| Boss defeated | 3,000 |
| Phase cleared (Swarm and Mini-boss) | 250 each |
| Time bonus per whole second left when a phase is cleared | 10 |
| Win bonus (boss defeated) | 1,000 |

- Every **finished run — win or Run Over — is saved** to local recent history and is eligible for the top-10 list, best score and "NEW BEST" badge. A win's boss/win bonuses naturally put winning runs above most failed ones. Unfinished runs (page closed or quit mid-run) are not saved.
- Score events are emitted by the simulation; `scoring.ts` and its tests own the table. Tuning may change values in config without changing event types.

**Phase 1 — Swarm**

- Goal: destroy **100 robots** before the timer ends. Starting timer: **90 seconds**.
- Small robots (working archetypes):
  - **Skitter drones** — ground robots that approach and attack at close range.
  - **Perch drones** — robots on low rooftops/ledges that fire slow, telegraphed projectiles; they push the cannon's vertical auto-aim into use.
  - **Volatile variants** — red-highlighted versions of the above. When destroyed they explode and chain-react with nearby robots, making them high-value targets.
- All 100 kills count equally toward the quota; the HUD shows remaining kills. Spawns arrive in waves from arena edges and perches, with a simultaneous-active cap (starting value ~16–20, lower on low-quality/mobile settings) and a ramp so the fight stays busy without swamping the phone.
- Initial target pace: a competent four-tank squad clears Swarm in roughly 40–65 seconds, leaving time bonus. Timers remain config values and will be tuned if the squad clears it too easily.
- Swap-rate: Rotary pickups drop regularly during this phase so players experience a temporary rapid-fire weapon before the mini-boss.

**Phase 2 — Mini-boss**

- Goal: defeat the **construction walker** (functional descriptor; final name to be chosen) before the timer ends. Starting timer: **60 seconds**; starting HP **3,000** (initial value scaled for the four-tank squad; tune in config).
- A construction-machine robot, several times the tank's height, that stomps in from the far end. It has three readable, telegraphed attacks, each anchored on a living squad tank (chosen deterministically) and damaging any squad tank inside the marked area:
  - wrecking-ball sweep in a frontal arc (short range),
  - lobbed rubble with marked landing circles (ranged),
  - stomp/shockwave if a tank stays underneath.
- It has no separate weak-point subsystem in the first version; shots hitting its body count. It staggers briefly when hit by a Siege Rocket.
- Drops a Siege Rocket pickup at start and at health thresholds (starting values: 66% and 33%). The fight tests dodging, using the corridor to stay locked while the mech moves, and timing heavy pickups.
- On defeat: brief explosion/score pop and transition to Boss.

**Phase 3 — Boss**

- Goal: defeat the **tower walker** (functional descriptor; final name to be chosen) before the timer ends. Starting timer: **90 seconds**; starting HP **9,000** (initial value scaled for the four-tank squad; tune in config), with a phase change at 50%.
- A skyscraper-scale demolition walker/crane machine that rises into the arena from the far edge. It is visibly bigger than the mini-boss and dominates the skyline. Original design language: exposed girders, crane arm, billboard panels and hydraulic limbs — not a copy of any reference game's building robot.
- Telegraphed attacks across two phases, anchored on living squad tanks (chosen deterministically) and damaging any squad tank inside the marked area; wingmen try to drive out of telegraphed areas:
  - wrecking-ball slam producing expanding shockwave rings to drive around;
  - debris barrage with marked landing circles;
  - crane-arm sweep along one side of the arena, with a safe gap.
  - At 50% HP the fight escalates (faster patterns and/or additional debris) and one hero tower collapses for spectacle.
- Siege Rocket pickups appear at the start and at intervals/HP thresholds. Staggers interrupt dangerous attacks if timed well.
- No attack should be an unavoidable one-hit kill; every attack has a readable wind-up and a safe response.
- Defeating the boss triggers a short celebratory collapse/explosion sequence, then the Results overlay.

### 6.7 Weapons and pickups

| Weapon | Behaviour (initial values) | Source |
|--------|----------------------------|--------|
| **Cannon** | Default, unlimited. 20 damage per shot, about 3 shots/second, travels toward the locked point. | Always available; restored on respawn. |
| **Rotary** | Rapid fire, 8 damage per shot at about 8 shots/second, 150 rounds. Strong on swarms. | Regular drops in Swarm; occasional later drops. |
| **Siege Rocket** | Heavy single rocket, 250 damage plus splash, staggers the mini-boss/boss. 3 rockets per pickup. The intended boss-killer. | Swarm clear reward, mini-boss/boss thresholds. |

- Pickups drop from destroyed enemies (or scripted boss thresholds), arc/bounce briefly, then rest on the ground with a bright rotating beacon and a simple weapon icon/colour.
- Drive over a pickup to equip it automatically. Picking up a different special weapon replaces the current special and its remaining ammo; picking up the same type adds ammo. Pickups also restore 15 HP (capped at 100). **Only the local human player can collect pickups**; AI wingmen stay on the default Cannon and never consume special-weapon drops.
- No weapon-select button, no inventory management, no shopping or upgrades. If a pickup is ignored, it expires after a short time (starting value: 12 seconds).
- HUD shows the current weapon name, ammo (for specials) and a small pickup icon.

### 6.8 Destruction and feedback

- **Hero buildings:** two or three edge towers are pre-fractured into chunky panels. They show damage stages (cracks, missing facade pieces, tilt/wobble) and collapse on triggers: one when the mini-boss is defeated, one at the boss's 50% phase change, one optional from accumulated damage. Collapse uses pooled chunks with simple ballistic motion, dust clouds, screen shake and a score bonus. Rubble settles at the arena edge and never blocks the playable floor.
- **Street props:** barriers, crates, signs and generic vehicle/prop models break into debris when shot or caught in explosions. They add collateral-destruction satisfaction and small score.
- **Ground:** decals for scorch marks, cracks and craters accumulate up to a fixed pool limit; old decals are recycled. No terrain deformation or navigation changes.
- **Enemies and bosses:** hit flashes, sparks, smoke at low HP, staged explosions, debris chunks on death. Volatile robots have a clear red warning glow and chain-explosion telegraph.
- **Pooling:** projectiles, debris chunks, particles, decals and pickups are pooled. Chunks despawn/fade after a few seconds. Quality settings reduce particle/debris counts and active-enemy cap.
- This gives the feel of a city being wrecked without simulating a whole destructible city.

### 6.9 HUD and results

- **Top bar:** score (left), large countdown timer (centre), phase indicator (right; during Swarm also "robots left", during bosses a wide boss health bar).
- **Tank status:** HP bar near the bottom/side, current weapon + ammo, and a compact player avatar + callsign (§6.12); beside it three compact ally chips for Alpha, Bravo and Charlie showing HP or "Respawning Ns". Lock reticle/bracket in the centre.
- **Phase cards:** bold **blocking** title cards ("SWARM — Destroy 100 robots", then "MINI-BOSS" and "BOSS" with final original names from config TBD) shown for ~1 second while gameplay, spawns and the phase timer are frozen (see §6.6).
- **Results:** WIN or RUN OVER, player avatar + callsign, team score, phase reached, team kills, time used, player deaths, optional per-wingman kills/`allyDeaths`, personal best / NEW BEST badge, Retry and Home buttons. Local top scores (with avatar + callsign) reachable from landing/home.
- **Pause:** Resume, Restart, Settings, Quit. Settings: SFX volume, music volume, screen shake/reduced motion, quality (Auto/High/Low). Stored locally.
- **Start overlay:** Play, How to Play, best local score, sound toggle, links to Credits/Licences, and a compact Profile area (preset callsign picker + preset avatar picker, no text field, §6.12).
- HUD values cross from the game to Vue at a throttled rate (about 10 Hz) or via direct canvas/DOM writes; per-frame entity state never enters Vue reactivity. Boss bar updates must feel immediate; explicit events (phase change, lock, pickup, result) can push immediately.

### 6.10 Art direction and originality

- **Look:** bright, saturated arcade daylight; chunky, readable low-poly forms; strong silhouettes; crisp shadows; high-contrast FX. A tall warm-blue sky, grey-blue city blocks, amber road markings/barricades, and glowing red/purple enemies. This palette and layout are our own HUD/art identity, not a recreation of the reference game's screens.
- **Player tank and wingmen (proposed):** player tank has a vivid teal/turquoise hull with cream/yellow accents as the hero vehicle. The three AI wingmen share the low-poly tank silhouette but use distinct cooler/lighter accent stripes and roof numbers/emblems (1/2/3 or Alpha/Bravo/Charlie markers) so the player can immediately tell their tank from allies. No garage or unlockable variants.
- **Enemies:** original robot designs. Working archetypes and names are placeholders until art is finalised. Avoid copying the reference game's spider, building robot, three-headed dragon, griffin or other specific designs.
- **Hero-model production (settled after builder review):** the player tank, the three wingman tanks (same silhouette, distinct accents), swarm robots, mini-boss and boss are **original low-poly assemblies built in code from Three.js primitives and simple custom geometry**, with shared materials/vertex colours and deliberately chunky silhouettes. This needs no external art tool or missing asset pack, keeps triangle counts under our control, and makes the hero units unambiguously ours (covered by the project's CC BY 4.0 asset licence). CC0 city kits and props supply the surrounding block. If richer hero models are wanted later, custom glTF models can replace the code-built meshes without changing gameplay or licensing.
- **UI:** bold outlined arcade HUD and large numerals; system font stack or original CSS lettering, so no bundled font licence is required.
- **No photo avatars, real brands, real people or copied artwork.**
- **Audio:** one looping music track and a compact set of SFX (cannon, rotary, rocket, explosions, lock beep, pickup, hit, boss warning, UI click, win/lose stingers). Sound starts only after the first user gesture; mute and volume controls available. Assets must be CC0/CC BY/original and listed in the manifest. Synthesised Web Audio effects are acceptable and original.
- Every player-facing string is English. Text lives in code/UI templates, not baked into textures where avoidable.

### 6.11 Originality, naming and IP (no clone)

This game is **inspired by arcade mechanics, not adapted from the reference game**. The following is a hard requirement for every asset, string and design choice.

- **Public name:** not chosen yet. "City Run", *Tank! Tank! Tank!*, any "Tank! Tank! Tank!"-style repeated-word title, and anything confusingly similar are all rejected. The repository folder name `tank-game` is an internal placeholder only and must not be treated as the product name. Before any public launch, run a trademark/name search (including app stores, domains and social handles) on the chosen title; keep the final naming decision separate from the build. Candidate criteria: short, original, memorable, not descriptive of a clone, not an existing game/movie/brand.
- **No copied expression:** do not use or trace the reference game's logo, arcade flyer or cabinet art, screenshots, HUD frames, fonts, music, sound effects, names of characters/enemies/weapons, or any other protected material. Research images in `/research/reference-images/` stay internal and are never placed in the build or public marketing.
- **Original cast:** the teal/cream tank, skitter and perch drones, construction walker mini-boss and tower walker boss must have their own silhouettes, names, colours, animation style and attack expressions. Do not recreate the reference's spider, hornet, centipede, three-headed dragon, griffin, octopus, bee, Titan or building-shaped robot. The boss is a demolition crane/excavator walker with its own design, not a building that transforms.
- **Original presentation:** HUD layout, typography, logo, copy, sound palette, music and mission cards are designed for this game. Being a tank-versus-giant-machines arcade game is a genre, not a licence to copy another game's look or trade dress.
- **No implied affiliation:** internal docs may cite the reference for research; public pages and marketing should not use "Tank! Tank! Tank!" branding, logos, character names or claims of endorsement. Credits for third-party libraries/assets are factual and separate from the game's own title.
- **Review check:** before release, compare the name/logo, hero silhouettes, HUD and store/marketing copy side-by-side with the reference and remove anything that reads as a clone. When in doubt, choose the more original option.

### 6.12 Player profile: name and preset avatars (first release)

The first release gives the player a small **local profile** so the tank feels like theirs and local scores have a face and name. It is not an account and is not stored on a server.

- **Callsign/name picker (preset list only):** the player picks one generic callsign from a fixed list instead of typing. Starting list (final list in `app/data/callsigns.ts`): **Captain, Gunner, Commando, Bob, Ace, Rookie, Wrench, Sparks**. Each has a stable `nameId`, display label and optional colour accent. A default is preselected so the player can skip editing. The chosen callsign shows beside the avatar in the HUD, Results and local score list. **There is no free-text name field, no keyboard name entry and no text validation UI in the first release.** Names are generic English words/names, not names, titles or catchphrases from the reference game or other IP.
- **Preset avatars:** the player picks one from a grid of **original preset avatar icons**, for example six to eight stylised tank-pilot/robot badge designs built as original SVG/code (geometric emblems such as bolt, gear, star, shield, antenna, flame, wrench, chevron) in the game's teal/cream/warm palette. A default is selected so the player can skip choosing. Each preset has a stable id, label, colour and asset reference. Do not copy the reference game's photo frames, military-helmet/wrestling-mask overlays, NamCam presentation or characters.
- **Where it appears:** compact avatar + callsign in the HUD (near tank health/weapon) and on Results; the chosen callsign and avatar are included in the local `RunResult` and shown in the local top-score list. The Start overlay has a small Profile area (avatar thumbnail, callsign, "Change" button) that opens the avatar grid and callsign chips/list; the same editor is reachable from Settings/Pause. No profile editing is required to play — defaults work immediately.
- **Storage:** `tank-game:v1:profile` via the same typed local-storage layer, containing `{ schemaVersion, name: { kind: 'preset', nameId }, avatar: { kind: 'preset', presetId } }`. Validation on read falls back to defaults if missing/corrupt; unknown `nameId` or `presetId` falls back to the default option. `useProfile()` resolves the displayed callsign/alias text from the preset record. No email, account id or other PII.
- **Assets/licensing:** preset avatars are original project assets (CC BY 4.0) and appear in the credits/licence manifest as original UI art; the callsign list is original project copy. No seeded/default avatar art is downloaded from third parties.
- **Not now:** free-text typed names, custom-name validation/profanity filtering, camera capture, webcam permission prompts, file upload, photo cropping/filters, storing photos in localStorage/IndexedDB, peer avatars, or photo-based multiplayer avatars. None of that code or permission UI ships in the first release.

**Future seams (not built; see §8.10):** the profile model uses discriminated unions for both name and avatar — `name: { kind: 'preset', nameId }` now, optionally `{ kind: 'custom', text }` later; `avatar: { kind: 'preset', presetId }` now, optionally `{ kind: 'photo', ... }` later. A small `AvatarView` component and a `useProfile()` resolver handle rendering so HUD/results do not care which kind is active. A future custom-name feature needs trimming, Unicode/length limits, control-character stripping, safe rendering, profanity filtering and moderation before online use. A future camera feature needs explicit consent, local-only image storage (likely IndexedDB, not localStorage), a delete option and moderation/privacy rules before any sharing. Neither design is part of this release.

## 7. Site and UX details

- **Landing `/`:** game title/logo, one-sentence premise, large Play button, How to Play, local best score and local top-scores board (callsign/avatar/score), small control hint strip, Credits, Licences and Privacy links. Static and fast.
- **`/play`:** client-only game stage with overlays described above. Loading state (with progress) while the Three.js chunk and assets load; error state with Retry/Home if loading fails.
- **`/how-to-play`:** controls table/diagram for touch, keyboard and gamepad; phase overview; weapons and pickups; tips (drive targets into the central lock field, grab heavy weapons, shoot red robots, keep moving).
- **`/credits`:** human-readable grouped credits (see `research/refinements/credits-and-licences-pages.md`).
- **`/licences`:** categorized licence inventory (code/original work, libraries/tools, self-hosted services, 3D models, textures, audio, fonts/UI) with source, licence link and modifications, driven by the same manifest.
- **`/privacy`:** plain-English explanation of what stays in the browser (profile callsign, preset avatar, settings, scores), what Umami analytics records (cookieless aggregate page views and allowlisted game events; no callsigns/avatars/scores/profile), what GlitchTip error reports contain (scrubbed technical errors; no profile data), that services are self-hosted, and how to reach the project. No legal-compliance claims.
- **Navigation:** shared site header/footer on content pages; the play page uses a minimal back/home link and the game overlays.
- **Mobile:** landscape-first; on a portrait-held touch device show a blocking "Rotate your device to landscape" prompt, auto-pause and clear inputs; after rotation remain paused until Resume (never auto-resume); safe-area insets for notches; no page scroll/zoom/text selection during play; touch targets at least ~48 px; pause when backgrounded; optional fullscreen button; haptic vibration optional and not required. HUD and controls use the wider landscape layout (D-pad bottom-left, Fire bottom-right).
- **Accessibility:** semantic buttons with accessible names, visible focus, keyboard-operable menus, colour not the only lock/weapon indicator, reduced-motion setting, readable hit-target contrast. Full screen-reader play is not a goal for the action gameplay, but menus/pages must be usable.

## 8. Technical design

### 8.1 Stack and licences (checked 2026-12-28)

- Nuxt 4.7.1 (MIT), Vue 3.5.48 (MIT), Three.js 0.188.0 (MIT; `WebGPURenderer` from `three/webgpu`, WebGPU backend with automatic WebGL 2 fallback), Vite 8.4.6 (MIT), TypeScript 6.0.3 (Apache-2.0; 7.x is the native compiler and is not yet accepted by vue-tsc 3.4.5), `@vueuse/nuxt` / `@vueuse/core` 15.1.0 (MIT).
- Observability SDK: `@sentry/vue` 11.29.0 (MIT), sent only to our self-hosted GlitchTip. Build/deploy-only source-map tool: `glitchtip-cli` (MIT, beta; optional).
- Self-hosted services (not bundled in browser): Umami 3.x (MIT; app + PostgreSQL), GlitchTip 7.x (MIT; app + PostgreSQL, optional Valkey omitted in our deployment), PostgreSQL (PostgreSQL Licence), Caddy 2.x (Apache-2.0) for the static site container. Versions are pinned when deployed; every service is recorded in the licence manifest.
- Testing: Vitest 5.1.2 (MIT), `@nuxt/test-utils` 4.5.0 (MIT), `@vue/test-utils` 2.6.0 (MIT), `happy-dom` 21.0.4 (MIT); Playwright 1.66.1 (Apache-2.0) optional later.
- No Pinia, no UI framework, no extra modules without checking and recording their licences. Exact versions are pinned in the lockfile at setup; the table is updated on every added dependency.

### 8.2 Rendering and deployment

- Build as a **static site** (`nuxt generate` / prerender) and serve it from a small **Caddy** container in the owner's Kubernetes cluster. There is no gameplay backend or server-side rendering runtime.
- `/`, `/how-to-play`, `/credits`, `/licences`, `/privacy` are static HTML, hydrated normally.
- `/play` mounts the game inside a `<ClientOnly>` boundary and lazy-loads a `.client.vue` stage component plus the Three.js game code, so content pages do not ship the 3D bundle.
- If a Node host is added later, `/play` can use route rule `ssr: false`; not required now.
- No `window`, `document`, WebGL or localStorage access at module top level in code that can run during SSR.
- **Deploy target:** self-hosted Kubernetes (see §8.11). Public `NUXT_PUBLIC_*` identifiers (Umami script URL/website ID, GlitchTip DSN, release, environment) are baked in at image build; admin passwords, database URLs and source-map upload tokens come from Kubernetes Secrets and never enter the client bundle or repository. Manifests/Helm values live under `deploy/k8s/` with placeholder hostnames until the domain is chosen. The static output remains portable to any static host, but Kubernetes is the primary target.

### 8.3 Vue / Three.js boundary

- `app/game/` (or a top-level `game/`) is framework-agnostic TypeScript. It **must not import Vue or Nuxt**. It exposes a small `Game` API: mount to a canvas, start, restart, pause, resume, destroy, and events/snapshot callbacks.
- Vue components own overlays and HUD; only display-ready values (score, time, player HP, phase, remaining quota, boss HP, weapon/ammo, lock state, and each wingman's name/HP/respawn status) cross the boundary. Use a throttled HUD snapshot plus immediate events for phase changes, pickups and results.
- Never store Three.js objects, entity collections or per-frame vectors in `ref`/`reactive`; if an engine instance lives on a component, use `shallowRef`/`markRaw` or a non-reactive variable.
- Vue does not own the game loop. `requestAnimationFrame` runs inside the plain TS engine, with a fixed-step simulation (50/60 Hz) decoupled from rendering and a max frame delta clamp. Pause stops simulation; hidden tabs auto-pause.
- Input layer: one module normalises keyboard, touch buttons and Gamepad API polling into `{ forward, reverse, left, right, fire, pause }`; gamepad buttons/axes are polled in the loop, not pushed through reactive state. Touch/keyboard listeners live only in client code.
- Audio layer: plain Web Audio wrapper in the engine (or a tiny MIT audio library only if justified and recorded); must unlock after a user gesture and follow persisted volumes.
- **Renderer backend:** `GameRenderer.init()` constructs `new WebGPURenderer({ canvas, antialias, forceWebGL })` imported from `three/webgpu`, then `await renderer.init()` before the first render. `WebGPURenderer` uses WebGPU when available and falls back to its WebGL 2 backend automatically; `forceWebGL: true` is reserved for QA (`/play?renderer=webgl`) and automated/manual fallback checks. Log/report the active backend via `renderer.backend.isWebGPUBackend`. Built-in materials (`MeshStandardMaterial`, `MeshBasicMaterial`, etc.) are converted automatically; custom shading (if ever needed) must use TSL/node materials. Do not introduce `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` or WebGL-only post-processing/`EffectComposer`; our FX are meshes/particles/screen-space work that run on both backends. Bundle-size and frame-rate budgets are checked on both backends.

### 8.4 Proposed directory structure

```text
app/
  app.vue
  layouts/default.vue
  pages/
    index.vue
    play.vue
    how-to-play.vue
    credits.vue
    licences.vue
    privacy.vue
  plugins/
    errorTracking.client.ts # Sentry/Vue client init -> self-hosted GlitchTip
  utils/
    analytics.ts           # allowlisted Umami event wrapper, no PII
    errorTracking.ts       # error scrubber + reportError helper
    credits.ts             # manifest validation/grouping (browser-safe)
  components/
    site/…                 # header, footer, buttons
    game/
      GameStage.client.vue # mounts canvas + engine
      GameHud.vue
      StartOverlay.vue
      PauseOverlay.vue
      ResultsOverlay.vue
      TouchControls.vue
      PhaseCard.vue
      ScoreBoard.vue        # local top-10 list with avatar/callsign/score
      AvatarView.vue        # renders preset avatar now; accepts future avatar kinds
      AvatarPicker.vue      # original preset avatar grid
      CallsignPicker.vue    # preset generic callsign list (no text input)
      ProfileEditor.vue     # preset callsign + preset avatar choice
  composables/
    useProfile.ts
    useSettings.ts
    useScores.ts
    useGameSession.ts
  data/
    credits.ts             # single credits/licence manifest
    avatars.ts             # original preset avatar ids/labels/colours/art refs
    callsigns.ts           # preset generic callsign ids + labels (Captain, Gunner, Bob…)
  game/                    # plain TS, no Vue/Nuxt imports
    engine.ts
    loop.ts
    input.ts
    ai.ts                  # deterministic WingmanController (MVP AI wingmen)
    rng.ts                 # seeded RNG for gameplay + AI
    config.ts
    state.ts               # phases, run rules
    aiming.ts              # lock corridor / target selection
    weapons.ts
    scoring.ts
    entities/…
    systems/…              # spawn, collision, destruction, pickups
    render/…               # Three.js scene, camera, FX, materials
  assets/                  # selected fonts/icons if any; otherwise public/
public/
  textures/                # selected CC0 city textures
  licenses/                # full licence texts + THIRD-PARTY-NOTICES.md
scripts/
  generate-third-party-notices.mjs
deploy/
  web/Dockerfile, Caddyfile
  k8s/                     # Kustomize for web + Umami + Postgres; GlitchTip Helm values/README
  README.md                # prerequisites, secrets, backups, source-map upload, domain questions
test/
  unit/
  nuxt/
  e2e/ (optional later)
research/                  # research only, never shipped
docs/superpowers/specs/    # this spec and future design docs
```

### 8.5 Game simulation design

- **Phase-driven finite state machine:** `idle/start → phase-intro → phase-play → … → results` (plus `paused`). The run's phase list comes from the level definition (for the city: Swarm → Mini-boss → Boss). Each phase definition supplies its intro card, timer, objective(s), spawn/boss script and clear/fail rules. The first release implements only the objective/spawn types the city needs, but the run loop iterates the phase list rather than hard-coding exactly three phases. A pure function handles kill-count/HP/timer events so the whole run can be simulated in unit tests without rendering.
- **Participants and commands:** simulation state is built around `Participant` slots (`id`, slot index, control kind: `local-human`, `ai` or `remote-human`, team id). The MVP seeds **four participants: `p0` local-human (the player) + `p1`–`p3` AI wingmen (Alpha, Bravo, Charlie)**, all on the same team. Input is expressed as per-participant `InputCommand` values (`forward, reverse, left, right, fire, pause`) for the current tick. A local input adapter supplies `p0`; `GameSim.step()` computes commands for `ai` participants internally through the deterministic `WingmanController` (using the sim's seeded RNG), unless an explicit command is passed (future remote/test). No remote-human transport, lobby or netcode is built now; future online co-op can replace AI seats with remote humans and leave AI in the rest.
- **Deterministic core:** injectable RNG seed and fixed timestep. Unit tests advance the simulation by ticks and assert state changes. Rendering, input and audio are adapters around this core. Simulation state and events are plain serialisable data (ids, numbers, enums) with no Three.js objects or DOM references, so future co-op netcode or replays can use the same core without a rewrite. No rollback, prediction, snapshot transport or server authority is implemented now.
- **Entities:** tanks (one per participant — four in the MVP: player + three AI wingmen, each at `tankStart`/`allyStarts`), enemies (skitter/perch/volatile variants, mini-boss, boss), projectiles (player/ally/enemy), pickups (collide with the local human only), destructible props/buildings, FX. Friendly fire between squad tanks is disabled. Wingman picks/dodging/formation are produced by `WingmanController` in the simulation, deterministic from seed + snapshot; no ML, network or GPU compute is involved. Simple circles/spheres/capsules for collisions; no heavy physics engine in the first version. Ballistic debris/fx may use tiny custom kinematics.
- **Spawner:** data-driven wave table for Swarm (counts, types, spawn points, intervals, active cap by quality), scripted timed thresholds for bosses. Keeps total quota exactly 100 regardless of active cap; stops spawning when the quota is met.
- **Aiming:** project an aim corridor from the camera/screen centre or tank-forward plane (documented convention), collect eligible enemy aim spheres, apply stickiness and centre-distance scoring, produce a lock target or none. Turret and projectiles consume the lock. The corridor is visually represented in the HUD and 3D.
- **Destruction:** building/prop metadata includes damage stages, fracture pieces, collapse triggers and debris palette. Rendering spawns pooled pieces; simulation tracks score/state only. Trigger events (phase cleared, boss 50%) are explicit.
- **Asset loading:** preload the run's models/textures/audio behind the loading state; report progress to the loading overlay (percentage or indeterminate). On load failure, report a scrubbed error (if error reporting is configured), show an English error message (with an error reference when available) and a Retry button that recreates the game and retries loading; Home remains available.

### 8.6 Scores and settings persistence

- VueUse `useLocalStorage` wrapped in typed composables/repository; keys use `tank-game:v1:` prefix.
- `ScoreRepository` interface: `getBest(levelId)`, `listRecent(levelId, limit)`, `save(RunResult)`. `RunResult` includes `id`, `levelId` (a level-registry id; the first release's only value is `'city'`), `mode` (a mode id; first release `'pve'`), `score`, `phaseReached`, `kills`, `durationMs`, `deaths` (local player only), `allyDeaths` (AI wingman knockouts), `createdAt`, `rulesVersion`, local profile fields (`alias`, `avatar` as an `AvatarSelection`), and optional future fields such as participant/team summaries. Types use registry-id strings rather than a literal union that only allows city/PVE.
- **Profile storage:** `tank-game:v1:profile` holds `{ schemaVersion, name: { kind: 'preset', nameId }, avatar: { kind: 'preset', presetId } }`. `useProfile()` validates/migrates reads, falls back to the default preset callsign (e.g. Captain) and default preset avatar on missing/corrupt/unknown data, resolves the displayed callsign text from the preset record, and exposes reactive profile state to the HUD, Start overlay, Settings and Results. It is local metadata only, never sent to a server. Both `name` and `avatar` are discriminated unions so future `kind: 'custom'` names and `kind: 'photo'` avatars can be added without changing components that consume the resolved profile.
- LocalScoreRepository keeps top 10 scores per level/rules version, sorted by score then time/newer; validates and migrates old data; corrupt data falls back to defaults without crashing. No PII, no analytics, no account.
- Future shared leaderboard: add `RemoteScoreRepository`/`HybridScoreRepository` and/or a leaderboard service later. Local play remains the default with no network dependency; stable identifiers/`rulesVersion` are present from day one. Server-side validation, moderation and anti-cheat are explicitly future work.

### 8.7 Asset and licence pipeline

- **3D models — hero units:** tank, swarm robots, mini-boss and boss are authored as original low-poly primitive/custom geometry in `app/game/render/` (see §6.10). They count as project original assets (CC BY 4.0), are listed in the manifest, and need no external model tool to start; no sourced kit is required for them.
- **3D models — city and props:** Kenney City Kits (CC0), Poly Haven models (CC0), Quaternius packs marked CC0 on the pack page (e.g. Downtown City MegaKit, Animated Tanks Pack) and similar verified sources. Convert to glTF/GLB for Three.js; optimize and record conversion/retexturing as modifications. Only include files actually used.
- **Textures/materials:** Poly Haven CC0, ambientCG CC0, StockSnap CC0 photos where useful. Prefer seamless PBR base-colour/roughness at 512–1024 px (512 default for phone). No Pexels/Pixabay/Unsplash unless the policy is changed.
- **Audio:** original Web Audio synthesis and/or CC0/CC BY tracks/SFX from verified sources; every file recorded.
- **Single manifest:** `app/data/credits.ts` entries for libraries, original work, models, textures, audio, fonts/UI. `/credits` and `/licences` both render from it. Include full licence texts under `public/licenses/` and keep evidence URLs/snapshots. A unit test or build check fails if a shipped dependency/asset is unlisted.
- **Never ship:** `/research/reference-images/` or any Namco Bandai material; QAL packs; NC/ND assets; real-world brands/logos; fan art.
- **Optimisation:** shared materials, instancing for drones/buildings, glTF mesh compression only if it does not add heavy runtime dependencies (decide at implementation), texture size caps, pooled FX, mobile low-quality mode, lazy game bundle, preload only what the run needs.

### 8.8 Performance targets (to validate, not guaranteed)

- Desktop target: 60 fps at 1080p-class displays with quality High and DPR capped at 2.
- Mobile target: at least 30 fps on a mid-range recent phone held in landscape with quality Auto/Low and DPR capped around 1.5; 60 fps where hardware allows. Validate the target on both the WebGPU backend (where the device supports it) and the forced WebGL 2 fallback; log which backend ran. WebGPU-first is not a promise of better fps on every phone, only the preferred backend with a supported fallback.
- Initial budgets to tune: ≤120k triangles and ≤120 draw calls in the typical boss frame; ≤15 MB compressed initial game-route payload (models + textures + audio) before optional extras; debris/chunk pool ≤100 pieces; active swarm cap ≤20 (High) / ≤14 (Low).
- Verify with Chrome DevTools performance traces and at least one real iOS/Android device before claiming mobile readiness. Do not rely on desktop emulation alone.

### 8.9 Testing

- **Vitest config:** `vitest.config.ts` with `defineVitestProject` from `@nuxt/test-utils/config` for the Nuxt project and plain Node projects for unit/e2e. `"type": "module"` in `package.json`.
- **Unit tests (`test/unit/`):** run state machine (100 kills → mini-boss → boss → win; timer expiry in each phase; blocking phase intros; respawn penalties), determinism with a fixed seed, four-participant squad setup (`p0` human + `p1`–`p3` AI), WingmanController behaviour (steers into lock corridor, fires only when locked, counts kills/damage, ignores pickups, respawns after 5s without timer penalty, avoids marked danger zones in fixtures), friendly-fire off, level/phase definitions, aiming eligibility/stickiness/target priority, weapons/ammo/pickup replacement/heal, scoring, local score repository sorting/migration/corruption, profile callsign-id/avatar-id validation and default fallbacks, manifest completeness plus dependency/public-asset coverage, analytics allowlist/no-PII behavior, Sentry scrubber output. Simulate via fixed timestep; no DOM/Three.
- **Nuxt tests (`test/nuxt/`):** `mountSuspended` for `/`, `/how-to-play`, `/credits`, `/licences`, `/privacy`, HUD (including three ally chips/HP/Respawning status), `ScoreBoard` and overlays; profile editor, avatar picker and callsign picker (selecting presets updates HUD/results and persists locally; no text input field); loading progress/error/retry, auto-pause and landscape rotate prompt/resume; storage composable defaults; results formatting; links and accessible names; use `mockNuxtImport`/`mockComponent` where needed. Reset global state between tests.
- **E2E (optional, after shell exists):** `@nuxt/test-utils/e2e` `setup()`, `$fetch` route checks, `createPage`/Playwright for start → pause → restart flows in a real browser. Rendering/performance is checked in a real browser/device on **both** WebGPU (where available) and the forced WebGL 2 fallback (`/play?renderer=webgl`), verifying the logged backend and visual parity; happy-dom cannot render WebGPU/WebGL, and the engine core must remain testable without it.

### 8.10 Extension seams for future levels, modes, profiles and multiplayer

These seams are **cheap design choices in the first release**, not implementations of future features. They keep the options from §3 open. They should stay small: data + narrow interfaces, not speculative frameworks, unused menus or dead networking code.

1. **Levels as data packages.** A `LevelDefinition` describes: id (e.g. `city`), display name, theme/asset references, arena bounds and collision layout, destructible set-piece metadata (damage stages, fracture pieces, collapse triggers), camera/environment settings, tuning overrides and an ordered list of phase definitions. The engine and simulation receive a `LevelDefinition`; they do not hard-code city coordinates, building counts or enemy stats. The first release ships exactly one definition (`city`). Future ruins/industrial/harbour levels add a definition + assets + credits entries; routing can later use `/play?level=<id>` or a level page without changing the engine API.
2. **Phases and objectives as data.** A phase definition contains an intro card, timer, objective list (e.g. destroy quota, defeat actor/target, survive, reach score), spawn/wave table and clear/fail events. The city uses three definitions (Swarm, Mini-boss, Boss). The run loop walks a phase list in order, so later modes/levels can use different counts and objective mixes. Only the objective/spawn types the city needs are implemented now.
3. **Mode definitions.** `GameModeDefinition` (e.g. `pve` now; later `pvp`, `team-pvp`, `coop`) selects rules: participants/teams, win/lose conditions, scoring/friendly-fire rules, phase list or match settings. PVE is the only mode implemented. PvP/Team PvP later reuse tanks, weapons, input, physics and rendering through a different ruleset/participant setup; do not build a mode-select UI or team logic now.
4. **Participants, teams and input commands.** The simulation owns tank/participant slots, not a single global "player". The MVP has four participants: `p0` local human + `p1`–`p3` AI wingmen (Alpha/Bravo/Charlie) on one team. Each tick receives a per-participant `InputCommand` (`forward, reverse, left, right, fire, pause`); the local adapter supplies `p0`, and `GameSim` fills AI participants from deterministic `WingmanController` logic. HUD/camera follow the local human; ally chips show the three AI tanks. `teamId` is already used to group the squad and is metadata for future team modes. Future room-code online co-op can hot-swap a seat's driver mid-run: remote human joins an AI wingman's live tank, and AI resumes control if that human leaves/disconnects (seat ownership is a future server/lobby concern; the sim just receives a command per seat each tick, with explicit commands overriding AI for that tick). That networking/lobby/handover is not built now.
5. **Deterministic, serialisable simulation core.** Fixed tick, seeded RNG, plain-data entities/events, no DOM/Three.js/Vue/storage/network inside the simulation. Inputs enter by tick; events (shots, hits, kills, pickups, phase changes, results) leave the core. This is the standard foundation for replay tests and for several future network models (server-authoritative, lockstep or rollback); the same plain-TS simulation core (no Three.js/DOM/Vue/storage/network imports) is intended to run unchanged inside a future server-authoritative room service, while the Three.js renderer and Vue UI stay client-only. No netcode, prediction, rollback, state sync, WebSocket, lobby, room server or room-code system is built in the first release.
6. **Online co-op room codes later (not now).** A future room-code feature would need a realtime backend, lobby/session service, join flow, reconnect handling, state sync/authority, latency compensation, chat/abuse handling and matchmaking/privacy decisions. None of that is decided or planned here. The seams above simply avoid making it a rewrite: deterministic simulation, participant input frames, stable ids and a renderer-agnostic core.
7. **Scores, leaderboards and identity.** Run results already carry `levelId`, `mode`, `rulesVersion`, run id, local alias/avatar selection and optional participant/team summaries. `LocalScoreRepository` implements the interface now; later `RemoteScoreRepository`/`HybridScoreRepository` can submit to a shared leaderboard. Account identity, anti-cheat, moderation and privacy are future design work. Local play must remain network-independent.
8. **Player profile: preset callsign/avatar now; custom names and camera avatars later.** The first release stores a local `PlayerProfile` with `name: { kind: 'preset', nameId }` (from `callsigns.ts`: Captain, Gunner, Commando, Bob, etc.) and `avatar: { kind: 'preset', presetId }` (from `avatars.ts`). UI uses `CallsignPicker`, `AvatarPicker` and `AvatarView`; `useProfile()` resolves display text and image for HUD/results/scores. Future free-text names can add `name: { kind: 'custom', text }` with trimming, length/Unicode rules, safe rendering, profanity filtering/moderation and, before shared use, uniqueness rules. Future camera avatars can add `avatar: { kind: 'photo', … }` with its own design for explicit camera consent, local-only image storage (likely IndexedDB), deletion, denied-permission fallbacks, and moderation/privacy before any online sharing. No text-name input, camera code, permissions, uploads or photo storage are built now, and none of the reference's NamCam branding/frames/presentation may be copied.
9. **Assets, credits and levels.** The credits manifest supports entries with a `usedIn` list across multiple levels/modes. Preset avatars are original project UI assets and are listed as such; future user photos are user content, not project assets, and must never be uploaded or added to the credits manifest without consent. Adding a future level means adding its assets, licence records and credit entries — not changing the credits/licences page code.
10. **Routes and UI.** `/play` starts the city level now. Future level select, mode select, lobby/room routes and leaderboards can be added as extra Nuxt pages/params. No empty nav items or disabled mode buttons are shown in the first release.
11. **What is deliberately not built now:** a gameplay server or database (the auxiliary analytics/error services in §8.11 are separate infrastructure and never part of game rules), accounts, WebSocket/room codes/lobby, netcode, remote-human players, extra level definitions or art, PvP/team logic, mode/level-select UI, shared leaderboard UI, replays, PWA/service worker, camera/photo capture, uploads, photo-avatar storage, or Jev/ML-driven AI. The MVP's three AI wingmen are implemented; each future feature gets its own design and plan if and when chosen.

### 8.11 Self-hosted analytics, error reporting and Kubernetes deployment

**Architecture:** the game remains a static client-only build. The Kubernetes cluster hosts three things: (1) a small Caddy container serving `.output/public`; (2) Umami + PostgreSQL for analytics; (3) GlitchTip (plus PostgreSQL) for error tracking. No gameplay data or saves leave the browser; these services are auxiliary and never on the gameplay critical path.

- **Analytics — Umami (MIT, self-hosted):** cookieless page/event analytics, app + PostgreSQL only; no third-party ad/analytics network, no session replay, no `umami.identify`. Tracker script is served from our own analytics hostname and injected only in production when `NUXT_PUBLIC_UMAMI_SCRIPT_URL` and `NUXT_PUBLIC_UMAMI_WEBSITE_ID` are configured; automatic SPA pageviews handle routes. Custom event allowlist only: `run_started` (optional `quality`), `phase_reached` (`phaseId`, `phaseIndex`), `run_ended` (`outcome: 'win' | 'run-over'`, `phaseId`), `how_to_play_opened`, `credits_viewed`, `licences_viewed`. **Never send** callsign, avatar, score, run ID, profile, local storage, free text or precise timestamps beyond Umami's own request time. Analytics wrapper is a safe no-op when disabled, blocked or unavailable. Dev/test/e2e builds leave it disabled. Nuxt integration uses the official Umami `app.head`/`useHead` script snippet plus our tiny allowlist wrapper (the `nuxt-umami` module was evaluated but is unnecessary; plain injection avoids an extra dependency and gives exact control over data). Admin login uses a non-default password; the dashboard is protected by Cloudflare Access while only `/script.js` + event ingest are publicly bypassed.
- **Error reporting — GlitchTip (MIT, Sentry-SDK compatible, self-hosted):** browser/Vue errors are sent by `@sentry/vue` (MIT) only when `NUXT_PUBLIC_GLITCHTIP_DSN` is set. Errors only — `tracesSampleRate: 0`, all session replay sampling 0, no performance/profiling, no user identity, `sendDefaultPii: false`, breadcrumbs disabled. A `beforeSend` scrubber whitelists error exception/stack frames, platform, release, environment and coarse `tags.area` (e.g. `game-load`, `router`, `ui`); it removes `user`, `request`, URL query/hash, `breadcrumbs`, `extra`, `contexts` and any accidental profile/score fields. Loading/loop failures call `reportError(error, { area })`; the English error overlay may show the returned event reference. Error reporting failures are swallowed and never mask the game error. Source maps: production builds emit hidden source maps; a deploy step (secret CI/job token) uses `glitchtip-cli` (MIT, beta) to inject debug IDs and upload maps to GlitchTip, and maps are not publicly served. If upload is skipped, errors still arrive with minified stacks.
- **Privacy:** `/privacy` explains local-only profile/scores/settings, aggregate Umami data, scrubbed GlitchTip error reports, self-hosting, and how to contact the project. No accounts, no cookies, no PII, no advertising, no session recording. Retention values are documented from actual GlitchTip/Umami configuration. No claim of legal certification; any jurisdiction-specific consent requirement is the owner's decision.
- **Kubernetes manifests (`deploy/k8s/`) for the owner's cluster:** k3s managed by Rancher; web, Umami, GlitchTip and one shared PostgreSQL StatefulSet (databases `umami` and `glitchtip`, users via init SQL) all live in a single namespace (default `tank-game`). k3s default `local-path` PVCs; because those volumes are node-local, include pg_dump CronJobs to a backup PVC plus off-cluster copy/restore runbook. Cloudflare Tunnel provides public hostnames and edge TLS, so manifests create ClusterIP Services only (no public Ingress/LoadBalancer/cert-manager required): `game.<domain>` → web:8080, `analytics.<domain>` → umami:3000, `errors.<domain>` → GlitchTip web Service (tunnel target depends on whether `cloudflared` runs inside the cluster). Cloudflare Access protects admin dashboards; public bypass only for Umami tracker/ingest and GlitchTip Sentry ingest paths. GlitchTip uses the official Helm chart (pinned), bundled Postgres/Valkey disabled, `DATABASE_URL` from Secret, `GLITCHTIP_DOMAIN=https://errors.<domain>`, `ALLOWED_HOSTS` including the public host + internal Service name + localhost, `CSRF_TRUSTED_ORIGINS`, existing in-cluster mailserver SMTP via `EMAIL_URL`/`DEFAULT_FROM_EMAIL`/admin email, registration disabled, uptime/logs/MCP disabled, 90-day retention and shared uploads PVC for source maps. Secrets are created out-of-band (plain k8s Secret, External Secrets or Sealed Secrets); no real secrets committed. README documents remaining placeholders (domain/hostnames, registry, SMTP details, admin email, backup target, Access policy, namespace), build/source-map steps, apply order and verification. Live rollout happens only after the owner supplies those details.
- **Build config:** `NUXT_PUBLIC_*` public identifiers are Docker build args baked into the static image; admin/API/source-map secrets live only in cluster Secrets/deploy environment. No telemetry code is active in unit/Nuxt tests or local dev by default.

## 9. First-release scope (definition of done)

- Static Nuxt site builds and serves `/`, `/play`, `/how-to-play`, `/credits`, `/licences`, `/privacy`.
- One complete city-level run: start overlay → 100-kill swarm → mini-boss → boss → win or timer-out results → retry, with pause/settings.
- Locked arcade controls work with keyboard, touch and gamepad; auto-aim corridor works and is readable.
- A four-tank squad (player + three AI wingmen Alpha/Bravo/Charlie) plays the run: auto-commands work deterministically, ally HP/ally-HP chips/ally respawns work, wingmen contribute to quota/boss damage/score, friendly fire is off, wingmen do not take pickups.
- Tank, three distinct-friendly wingman tanks, two swarm archetypes + volatile variant, mini-boss and boss have original code-built low-poly visuals, working attacks and telegraphed feedback; city environment uses selected CC0/CC BY assets or original geometry.
- `WebGPURenderer` uses the WebGPU backend where available and automatically falls back to its WebGL 2 backend; both paths pass the visual/QA checklist (including `/play?renderer=webgl`), with the active backend logged. No WebGL-only shader/post-processing APIs are used.
- Cannon, Rotary and Siege Rocket work with pickups, replacement, healing and HUD.
- Destruction: hero building collapses/prop debris/decals/explosions with pooling and a Low quality option.
- Local top scores, best score and settings persist across reloads; both wins and Run Over results are saved; corrupt data falls back safely. Full offline/PWA play is out of scope.
- The simulation is driven by a `LevelDefinition`, a phase list and participant commands; only the city level, PVE mode and the four-tank squad (one local human + three deterministic AI wingmen) are implemented. No additional level, mode, network/lobby or Jev/ML AI UI is exposed.
- Local profile works: preset generic callsign picker (Captain, Gunner, Commando, Bob, etc.) + preset avatar picker, shown in HUD and Results, persisted locally with safe defaults. No free-text name field, camera/photo upload or permissions exist in the first release.
- Credits and Licences pages are complete and match shipped files.
- Unit and Nuxt tests pass for the rules, storage, manifest and pages; a basic real-browser smoke run is performed.
- Licence/provenance ledger complete; no reference or unlicensed assets in the build; self-hosted service licences listed too.
- Privacy-friendly analytics/error-reporting code is in place with allowlisted events, PII scrubbing, safe no-op behavior, tests proving no aliases/avatars/scores/profile leave the client, and a `/privacy` page. No third-party telemetry endpoints are called in dev/test.
- Kubernetes deployment assets exist and validate: static web container + Kustomize, Umami/PostgreSQL manifests, GlitchTip Helm wrapper/values, README with placeholders for domain/ingress/TLS/storage/secrets/backups. Actual cluster rollout happens once the owner supplies cluster details.

## 10. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Auto-aim locks the wrong enemy, repeating the reference's frustration | Narrow, clearly marked corridor; sticky target; centre-distance priority; large aim spheres for bosses; deterministic unit tests; tune with playtests. |
| AI wingmen feel useless, steal the spotlight, cluster together or body-block the player | Deterministic WingmanController with role-relative offsets, target priority, lock-corridor firing and hazard avoidance; default Cannon only and no pickup theft; config-tuned reaction/hesitation; unit tests for lock/fire/respawn/pickup/dodge rules; playtest and tune boss HP/formation. |
| WebGPURenderer behaves differently on its WebGL 2 fallback or hits unsupported features | Built-in materials/TSL-compatible APIs only (no ShaderMaterial/onBeforeCompile/EffectComposer); `await renderer.init()`; log backend; QA normal WebGPU and forced WebGL 2 (`?renderer=webgl`) on desktop/phone; WebGL 2 remains the universal working baseline. |
| Mobile performance collapses during swarm/boss FX | Low-poly pooled entities, shared materials, instancing, quality toggle, DPR cap, active-enemy/debris budgets, real-device testing. |
| City destruction feels weak or too expensive | Hero collapsing set pieces + prop debris/decals/pooled chunks; no full physics city; quality scaling. |
| Available CC0/CC BY model kits look mismatched | Hero units are original low-poly code-built assemblies; build most city geometry from modular blocks and consistent-tint materials; use CC0 kit models for selected buildings/props; colour-grade and record modifications. |
| Timer/tuning makes the run unfair or too hard | All constants in config; define clear phase targets; playtest and adjust without code changes to rules; timers reset per phase. |
| Vue reactivity or SSR leaks into the game loop | Strict `app/game/` no-Vue boundary; client-only lazy stage; HUD snapshot/events; lint/test import rules. |
| Score data corrupts or storage is unavailable | Validated reads, safe defaults, migration/versioning, in-memory fallback; repository boundary. |
| Scope creep toward multiplayer/leaderboard/upgrades, while still wanting those options later | Keep only the small seams in §8.10 (data-driven level/phase/mode definitions, participant slots, deterministic core, repository boundary). Build no future-facing UI, backend, lobby, AI or netcode in the first release; each future feature needs its own design and plan. |
| Licence mistake ships | Single manifest, build/test completeness check, full licence texts (including self-hosted services), evidence links, reject NC/ND/QAL/reference material. |
| Analytics/error service down, blocked by an ad-blocker, or misconfigured | Telemetry wrappers no-op safely; game never waits on network; loading/error UI remains functional; verify with services disabled. |
| Privacy leak in telemetry/error payloads | Allowlisted analytics props; no `identify`/replay; Sentry PII off, no breadcrumbs, strict scrubber + tests; no profile/alias/avatar/score fields; privacy page documents actual data. |
| Cluster secrets, admin exposure or data loss | Secrets only in K8s Secrets/External Secrets; restricted dashboards; changed default passwords; disabled registration; backups for both Postgres databases; pinned images; placeholders until domain/cluster details supplied. |

## 11. Builder-check resolutions and calls for approval

### Resolved after builder review (builder calls in this revision; check while reading)

- **Scoring:** full initial score table added in §6.6; no combos or multipliers; all values in config.
- **Hero-model production:** tank, swarm robots, mini-boss and boss are original low-poly assemblies built in code from Three.js primitives/custom geometry; city/props come from verified CC0/CC BY kits or original code geometry. No external art tool is required for the first release.
- **"Offline":** means local persistence with no backend, not a PWA or no-network play. No service worker in the first release.
- **Failed runs:** every finished run (win or Run Over) is saved to local history and eligible for top-10/best score; quitting mid-run is not saved.
- **Phase cards:** blocking for ~1 second; gameplay, spawns and phase timer are frozen, and the timer starts when the card ends.
- **Hold Fire** repeats shots at weapon cadence; there is no auto-fire.
- **Swarm roster:** grounded Skitter drones + perched Perch drones + red Volatile variants; exactly 100 kills; active cap varies by quality.
- **Weapon set:** Cannon, Rotary and Siege Rocket only for the first release.
- **Original identity placeholders:** public title not chosen yet (internal codename `tank-game` only); teal/cream tank; functional descriptors "construction walker" (mini-boss) and "tower walker" (boss) until original names are chosen. See §6.11.
- **Tuning values** (timers, HP, damage, scores, lock corridor, spawn caps, wingman reaction/formation, boss HP 3,000/9,000 for the four-tank squad) are starting values kept in config for playtesting.
- **Dependencies/scope:** no Pinia, no UI kit, no backend, no shared leaderboard in the first release.
- **Future expansion kept open (not built):** more levels/themes, online co-op with room codes (remote humans replacing AI wingman seats, AI filling remaining seats), PVP/Team PvP, shared leaderboards, free-text custom names, camera/photo avatars and Jev/ML-driven wingman personalities are retained as future options. The first release keeps data-driven level/phase/mode definitions, four participant slots + per-tick command frames, a deterministic AI controller/simulation core, a `ScoreRepository` boundary, a profile/avatar union with `AvatarView`, and a multi-level credits manifest (§8.10). No lobby, netcode, remote players, Jev/model runtime, camera, upload, extra mode UI or gameplay backend is implemented now.
- **Player profile (this release):** pick one preset generic callsign (Captain, Gunner, Commando, Bob, Ace, Rookie, Wrench, Sparks) and one original preset avatar; saved locally and shown in HUD/Results/local scores; default fallback lets the user play without editing anything. No free-text name entry yet; `name: { kind: 'custom' }` and camera/photo avatars are future extension seams only (§6.12, §8.10).
- **Originality/name:** the public title is undecided; "City Run", clone-style names and reference IP are rejected (§6.11).

### Confirmed after draft

- **Landscape stage** (user-confirmed 2026-12-28) instead of the initial portrait proposal.
- **Per-phase timers and health/respawn rule** (user-confirmed 2026-12-28 "for now", kept in config): initial 90s Swarm / 60s Mini-boss / 90s Boss, timer resets per phase with time bonus on clear; 100 HP, unlimited 2s respawns, −5s current timer, pickup lost on death. Values remain tunable in level/tuning config without code changes to rules.
- **Steering mapping** (user-confirmed 2026-12-28): left/right turns the tank hull with the camera following (no strafing); up/down drives forward/reverse.
- **Self-hosted observability stack** (user-confirmed 2026-12-28): Umami via Nuxt `useHead` + allowlist wrapper, GlitchTip via `@sentry/vue` client plugin (no Sentry cloud), shared PostgreSQL, Caddy, Cloudflare Tunnel and `/privacy`.
- **Four-tank MVP squad** (user-confirmed 2026-12-28): the player plus three AI wingmen (Alpha/Bravo/Charlie) are in the MVP; rule-based deterministic AI, same tank rules, no pickup theft, AI deaths cost no timer.
- **WebGPU-first rendering** (user-confirmed 2026-12-28): Three.js `WebGPURenderer` with automatic WebGL 2 fallback and dual-backend QA. Jev/ML wingman personalities are future-only; WebGPU is not used for MVP AI.

### Needs your confirmation before approval

1. **This spec and the 17-task implementation plan as a whole** — final approval to move from planning to implementation (and the execution approach: Native or Subagent-driven). The user is currently reviewing both documents.
2. **For actual deployment (not needed until rollout):** domain/hostnames, container registry, SMTP service address/credentials/from address for GlitchTip, admin email, backup destination, Cloudflare Access preference and namespace name. Placeholders are fine during implementation.
