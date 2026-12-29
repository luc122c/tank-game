# Browser Tank Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first release of an original browser tank game — one city level, a four-tank PvE squad (player + three AI wingmen), 100-enemy swarm → mini-boss → boss, arcade controls, local profile/scores, a WebGPU-first/WebGL 2-fallback Three.js renderer, static Nuxt site and complete credits/licences.

**Architecture:** Nuxt 4/Vue 3 renders static content pages and game overlays; a lazily loaded client-only Three.js stage renders a deterministic, framework-agnostic TypeScript game simulation. Vue never runs the game loop. Levels, phases and modes are data definitions; the simulation takes per-participant input commands and emits plain-data snapshots/events for rendering, HUD, audio and results.

**Tech Stack:** Nuxt 4.7, Vue 3.5, Three.js 0.188, TypeScript 6.0, Vite 8.4, VueUse 15.1, Vitest 5.1, `@nuxt/test-utils` 4.5, `@vue/test-utils` 2.6, `happy-dom` 21.

**Spec:** `docs/superpowers/specs/2026-12-28-browser-tank-game-design.md`

**Status:** Draft awaiting final user approval — now **17 tasks** (Task 7B adds AI wingmen). **Confirmed:** landscape-first stage, per-phase timers/respawn as tunable config values, hull steering with camera follow, four-tank MVP squad (player + three AI wingmen), WebGPU-first `WebGPURenderer` with WebGL 2 fallback, 100-kill → mini-boss → boss run, Jev/ML as future-only, and the Umami + GlitchTip stack with k3s/Rancher/Cloudflare Tunnel/shared-namespace DBs/in-cluster mailserver. **Still awaiting:** user's review of the spec and this plan, final approval, execution approach (Native vs Subagent-driven), and deployment placeholders before rollout.

## Global Constraints

- **Scope:** PVE only, one city level, **four-tank squad = one local human + three deterministic AI wingmen (Alpha/Bravo/Charlie)**, one run = swarm (100 kills) → mini-boss → boss. AI wingmen are in the MVP. No PVP, online co-op, lobby, netcode, room codes, remote-human players, shared leaderboard, Jev/ML AI or gameplay backend code. Self-hosted analytics/error-reporting services and their manifests are the only auxiliary infrastructure in scope.
- **Future seams only:** level/phase/mode definitions, participant slots + per-command input, deterministic serialisable sim, `ScoreRepository`-shaped local scores, profile/avatar unions and multi-level credits. Do not build future UI, extra modes, camera code or services.
- **Controls:** only forward, reverse, left, right, Fire, Pause. No manual aim, target switching, right-stick aiming or touch-drag aiming. Left/right steer the hull; camera follows behind.
- **Orientation:** landscape-first. Desktop fills the landscape game viewport; phones play in landscape with safe-area inset handling. On a portrait-held touch device, auto-pause and show a blocking "Rotate your device to landscape" prompt; rotate back → stay paused until Resume. No portrait gameplay layouts.
- **Confirmed timers:** per-phase 90s Swarm / 60s Mini-boss / 90s Boss, 100 HP, 2s respawn, −5s current timer, pickup lost on death — kept in level/tuning config so values can be tuned without rule changes.
- **Language:** all player-facing text is English.
- **Originality:** no *Tank! Tank! Tank!* names, characters, enemies, weapons, UI, audio, art or trade dress. No "City Run" or "Tank Rodeo" product name. Public title is undecided; internal codename `tank-game` only. Research images are never shipped.
- **Profile:** preset callsign picker (Captain, Gunner, Commando, Bob, Ace, Rookie, Wrench, Sparks) + original preset avatar picker. No text-name field, no camera/upload/storage of photos.
- **Scores/settings:** local only via VueUse `useLocalStorage`; keys `tank-game:v1:profile`, `tank-game:v1:settings`, `tank-game:v1:scores`. Both wins and Run Over runs are saved; quit mid-run is not. Corrupt data falls back safely.
- **Licences:** code MIT; original assets CC BY 4.0; third-party CC0, CC BY 4.0 or CC BY 3.0 only (CC BY-SA deliberate exception only). No NC, ND, QAL, stock no-redistribution, logos or fan art. Check and record every dependency/asset; update the manifest in the same task that adds it.
- **Dependencies:** only the listed packages plus `@types/node` (MIT), `vue-tsc` (MIT) and `@sentry/vue` 11.29.0 (MIT, added in Task 15); no Pinia, UI kit, icon pack, animation library or physics engine. Record any addition in `app/data/credits.ts` and `research/licensing/framework-licences.md`.
- **Runtime:** static output (`nuxt generate`) served by a Caddy container on self-hosted Kubernetes; no gameplay server. `/play` is client-only; Three.js loads only there. No `window`/`document`/WebGL/localStorage access at module top level in SSR-reachable code.
- **Observability/privacy:** self-hosted Umami (cookieless analytics, allowlisted game events only) and GlitchTip (Sentry-compatible error tracking via `@sentry/vue` with strict PII scrubbing + source maps). Dev/test builds make no analytics/error requests. Never send callsigns, avatars, scores, profile, local storage, raw inputs or user identity. Sessions replay, Umami `identify`, browser tracing and Sentry breadcrumbs are disabled. Telemetry failure must never break the game. Cluster/admin secrets never enter the repo or client image; only public IDs/DSN are build-time `NUXT_PUBLIC_*` values.
- **Fixed values:** 60 Hz sim tick; city phase intro 60 ticks (from phase definitions); player respawn delay 120 ticks; player respawn timer penalty 300 ticks; AI wingman respawn 300 ticks with no timer penalty; tank 100 HP; Swarm 90s/quota 100; mini-boss 60s/HP 3000; boss 90s/HP 9000 with escalation at 50% (boss HP scaled for the four-tank squad). All tunables live in `app/game/config.ts` and the level definition.
- **Renderer:** WebGPU-first via Three.js `WebGPURenderer` imported from `three/webgpu`, which automatically falls back to WebGL 2; default `forceWebGL: false`, with `forceWebGL: true` reserved for QA (`/play?renderer=webgl`). `await renderer.init()` before rendering and log `renderer.backend.isWebGPUBackend`. Use built-in materials only; no `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, or WebGL-only `EffectComposer`/passes. Both backends must be checked visually/for performance.
- **AI wingmen:** `WingmanController` lives in the simulation, deterministic from snapshot + sim `SeededRng`, emits the same `InputCommand`; default Cannon only; cannot collect pickups; friendly fire off; kills/damage count toward quota/boss/score; AI deaths tracked as `allyDeaths` and do not penalize the timer. No ML/Jev/WebGPU AI in the MVP.
- **Testing:** TDD per task, with failing test shown before implementation. Every task ends with relevant tests passing and a commit. Nuxt-environment tests live only in `test/nuxt/`; plain units in `test/unit/`; never import `@nuxt/test-utils/runtime` and `/e2e` in the same file.

## Review Focus

1. **Cluttered lock corridor:** two targets equally near the centre, or a locked target crossing the corridor edge while another enters — must not flicker or snap to the wrong target. Tested in Task 7 (`aiming.spec.ts`).
2. **Phase-intro and timer boundaries:** inputs during the blocking intro, timer expiry on the same tick as a would-be clear, and a respawn penalty that drops the timer to 0 — must not move the tank, grant free time or produce a win after timeout. Timer decrement happens before commands/combat, so timeout wins ties. Tested in Tasks 6–8.
3. **Pickups at edge cases:** collecting the same special at full ammo, a different special while one is equipped, a pickup while dead, and collection at 100 HP — must add/replace/heal exactly as specified without negative ammo/HP. Tested in Task 7.
4. **Corrupt or old browser data:** invalid JSON, unknown callsign/avatar ids, out-of-range volumes and a stale score-book schema — must fall back to safe defaults rather than throw. Tested in Tasks 4 and 5.
5. **Lost/stuck input:** opposite keys held together, gamepad disconnect while firing, touch pointercancel/leave while holding Fire, pause while touching controls, and tab hidden during play — no stuck input and no simulation ticks while paused. Tested in Tasks 9 and 12.

---

## File Map

```text
package.json, nuxt.config.ts, vitest.config.ts, .gitignore
app/app.vue, app/assets/css/main.css
app/layouts/default.vue, app/layouts/play.vue
app/components/site/SiteHeader.vue, SiteFooter.vue
app/pages/{index,play,how-to-play,credits,licences,privacy}.vue
app/plugins/errorTracking.client.ts
app/data/{credits,avatars,callsigns}.ts
app/types/persistence.ts
app/utils/{credits,profile,settings,runResult,analytics,errorTracking}.ts
app/composables/{useProfile,useSettings,useScores,useGameSession}.ts
app/components/game/{GameStage.client,GameHud,StartOverlay,PauseOverlay,ResultsOverlay,TouchControls,PhaseCard,ScoreBoard,AvatarView,AvatarPicker,CallsignPicker,ProfileEditor}.vue
app/game/types.ts            # shared sim/level/event types
app/game/config.ts           # SIM constants + DEFAULT_TUNING
app/game/rng.ts              # SeededRng (mulberry32) used by all sim randomness
app/game/levels/city.ts      # CITY_LEVEL definition
app/game/modes/pve.ts        # PVE_MODE + createSquadParticipants() (p0 human + p1–p3 AI)
app/game/state.ts            # GameSim orchestration
app/game/ai.ts               # WingmanController (MVP AI wingmen)
app/game/aiming.ts           # selectLockTarget()
app/game/scoring.ts          # score table/event values
app/game/weapons.ts          # weapon defs + firing helpers
app/game/systems/{movement,swarm,bosses,destruction}.ts
app/game/input.ts            # keyboard/touch/gamepad -> InputCommand
app/game/loop.ts             # fixed-step loop
app/game/audio.ts            # original Web Audio SFX/music
app/game/engine.ts           # browser Game facade
app/game/storage/scoreBook.ts
app/game/render/{materials,models,cityScene,renderer,fx}.ts   # import Three from 'three/webgpu'
public/textures/*, public/licenses/{MIT.txt,Apache-2.0.txt,CC0-1.0.txt,CC-BY-4.0.txt,THIRD-PARTY-NOTICES.md}
test/unit/*, test/nuxt/*, test/e2e/*
docs/qa/manual-checklist.md (Task 14)
scripts/generate-third-party-notices.mjs (Task 13)
deploy/web/{Dockerfile,Caddyfile}; deploy/k8s/{web,umami,glitchtip,overlays}/…; deploy/README.md; .dockerignore (Task 16)
test/unit/{analytics,errorTracking,deployAssets}.spec.ts; test/nuxt/privacy.nuxt.spec.ts (Tasks 15–16)
```

---

### Task 1: Scaffold the Nuxt static app and test runner

**Files:**
- Create: `.gitignore`, `package.json`, `nuxt.config.ts`, `vitest.config.ts`, `app/app.vue`, `app/assets/css/main.css`, `app/layouts/default.vue`, `app/layouts/play.vue`, `app/components/site/SiteHeader.vue`, `app/components/site/SiteFooter.vue`
- Create: `app/pages/index.vue`, `play.vue`, `how-to-play.vue`, `credits.vue`, `licences.vue` (initial headings)
- Test: `test/nuxt/routes.smoke.nuxt.spec.ts`

**Interfaces:**
- Produces: Nuxt app with routes `/`, `/play`, `/how-to-play`, `/credits`, `/licences`; scripts `dev`, `build`, `generate`, `preview`, `test`, `test:unit`, `test:nuxt`, `test:e2e`; `default` and `play` layouts.

- [ ] **Step 1: Initialise the repository and install dependencies**

Run:
```bash
git init
npm init -y
npm install nuxt@^4.7.1 vue@^3.5.48 three@^0.188.0 @vueuse/core@^15.1.0 @vueuse/nuxt@^15.1.0
npm install -D vitest@^5.1.2 @nuxt/test-utils@^4.5.0 @vue/test-utils@^2.6.0 happy-dom@^21.0.4 typescript@^6.0.3 @types/node vue-tsc@^3.4.5
```
Set `"type": "module"` and the scripts above in `package.json`. Add `.gitignore` entries for `node_modules`, `.nuxt`, `.output`, `dist`, `.env`, `.DS_Store`.

- [ ] **Step 2: Configure Nuxt and Vitest projects**

`nuxt.config.ts`: modules `['@vueuse/nuxt', '@nuxt/test-utils/module']`, `css: ['~/assets/css/main.css']`, `compatibilityDate: '2026-12-28'`, and `app.head` title/viewport/description. `play.vue` uses `definePageMeta({ layout: 'play' })`.
`vitest.config.ts`: use `defineConfig` + `defineVitestProject` from `@nuxt/test-utils/config`; one Nuxt project named `nuxt` including `test/nuxt/**/*.spec.ts` with `environment: 'nuxt'`, `environmentOptions.nuxt.domEnvironment: 'happy-dom'`, `rootDir: fileURLToPath(new URL('.', import.meta.url))`. Add `unit` and `e2e` Node projects when their first tests arrive.

- [ ] **Step 3: Write the failing route smoke test**

```ts
// test/nuxt/routes.smoke.nuxt.spec.ts
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Index from '~/pages/index.vue'
it('renders the landing page heading', async () => {
  const page = await mountSuspended(Index)
  expect(page.get('h1').text()).toMatch(/tank/i)
})
```

- [ ] **Step 4: Run it and confirm the setup fails for the missing page/heading**

Run: `npx vitest run --project nuxt test/nuxt/routes.smoke.nuxt.spec.ts`
Expected: FAIL (missing page/component before creation). Then add the minimal app shell/pages and CSS (dark neutral page background, fluid typography, site header/footer, focused play layout) and re-run; expected PASS. Add smoke assertions for the other four pages in the same file.

- [ ] **Step 5: Verify typecheck/static generation and commit**

Run: `npx nuxt typecheck`, `npm run generate`, `test -f .output/public/index.html && echo STATIC_OK`.
Commit: `git add . && git commit -m "chore: scaffold Nuxt static app and test setup"`.

---

### Task 2: Shared game types, tuning, and city/PVE definitions

**Files:**
- Create: `app/game/types.ts`, `app/game/config.ts`, `app/game/levels/city.ts`, `app/game/modes/pve.ts`, `test/unit/helpers/testLevel.ts`
- Test: `test/unit/cityLevel.spec.ts`
- Modify: `vitest.config.ts` (add `unit` Node project)

**Interfaces:**
- Produces (exact names used by all later tasks):
```ts
export type Vec2 = { x: number; z: number };
export type InputCommand = { forward: boolean; reverse: boolean; left: boolean; right: boolean; fire: boolean; pause: boolean };
export type ParticipantControl = 'local-human' | 'ai' | 'remote-human';
export type Participant = { id: string; slot: number; control: ParticipantControl; displayName?: string; teamId?: string };
export type WeaponId = 'cannon' | 'rotary' | 'siege-rocket';
export type PickupKind = 'rotary' | 'siege-rocket';
export type EnemyKind = 'skitter' | 'perch' | 'mini-boss' | 'boss';
export type QualityLevel = 'high' | 'low';
export type PhaseEffect = { type: 'collapse-hero-building'; buildingIndex: number };
export type BlockerDef = { x: number; z: number; radius: number }; // circular collision blockers (city: [])
export type ObjectiveDef =
  | { type: 'destroy-quota'; enemyKinds: EnemyKind[]; count: number }
  | { type: 'defeat-boss'; bossKind: 'mini-boss' | 'boss'; hp: number; escalateAtHpFraction?: number; onEscalate?: PhaseEffect[] };
export type SpawnDef =
  | { type: 'swarm'; quotaByKind: { skitter: number; perch: number }; volatileChance: number; activeCap: { high: number; low: number }; spawnIntervalTicks: number }
  | { type: 'boss'; bossKind: 'mini-boss' | 'boss'; start: Vec2 };
export type PhaseDefinition = {
  id: string; kind: 'swarm' | 'boss'; title: string;
  intro: { text: string; durationTicks: number }; // city: 60 ticks
  timerSec: number; objectives: ObjectiveDef[]; spawn: SpawnDef;
  onClear: PhaseEffect[];    // effects fired once on clear; Boss phase uses []
  onFail: 'end-run';         // first release only ends the run; type leaves room for future fail rules
};
export type PropDef = { id: string; kind: 'barrier' | 'crate' | 'sign' | 'vehicle'; x: number; z: number; radius: number; hp: number };
export type HeroBuildingDef = { id: string; x: number; z: number; width: number; depth: number; height: number; hp: number; collapse: 'phase-effect' | 'on-damage'; fracturePieces: number };
export type LevelDefinition = {
  id: string; displayName: string; theme: string;
  arena: { width: number; depth: number };
  collision: { blockers: BlockerDef[] };
  assets: { textures: string[]; models: string[]; audio: string[] }; // asset keys resolved by renderer/manifest
  environment: { skyColor: string; fogColor: string; groundAccent: string };
  camera: { distance: number; height: number; lookAhead: number; fovDeg: number };
  tankStart: Vec2; allyStarts: Vec2[]; // 3 AI wingman starts (city: left/right/rear of player)
  phases: PhaseDefinition[]; props: PropDef[]; heroBuildings: HeroBuildingDef[];
  tuningOverrides?: Partial<TuningConfig>;
};
export type GameModeDefinition = {
  id: string; kind: 'pve' | 'pvp' | 'team-pvp' | 'coop'; displayName: string;
  participants: { min: number; max: number; aiFill: boolean; teams: boolean; allowedControls: ParticipantControl[] };
  friendlyFire: boolean; winCondition: 'complete-level' | 'eliminate' | 'highest-score'; scoring: 'pve' | 'pvp';
  phases: 'level-default' | string[]; // PVE uses the level's ordered phases
  matchSettings?: { timeLimitSec?: number; scoreLimit?: number; respawnDelayTicks?: number }; // unused in PVE first release
};
export const SIM_HZ = 60; export const SIM_DT = 1 / 60; export const DEFAULT_TUNING: TuningConfig; export const SCORE_VALUES: ScoreValues;
export const CITY_LEVEL: LevelDefinition; export const PVE_MODE: GameModeDefinition;
export function createSquadParticipants(): Participant[]; // p0 local-human (player), p1–p3 ai with displayName Alpha/Bravo/Charlie, same team 'squad'
export function makeTestLevel(overrides?: Partial<LevelDefinition>): LevelDefinition; // test fixture with tiny quota/HP/timers
export function makeTestParticipants(allyCount?: 0 | 1 | 2 | 3): Participant[]; // test helper in test/unit/helpers; default 0 for isolated rule tests, 3 for squad tests
```
These are the extension seams from spec §8.10: ordered phase definitions with intro text, objective lists, spawn data and clear/fail effects; level collision blockers, asset keys, presentation/camera/tuning data and destructible metadata; and a mode rules shape naming participants, teams, win conditions, scoring, phase selection and match settings. Only `kind: 'pve'`, `winCondition: 'complete-level'`, `scoring: 'pve'`, `phases: 'level-default'`, objectives `destroy-quota`/`defeat-boss`, effect `collapse-hero-building`, `onFail: 'end-run'`, and asset keys `textures` are implemented in the first release; `GameSim` rejects any unsupported mode/objective/effect value with a clear English error instead of silently ignoring it. City data: phases carry `intro: { text: 'Destroy 100 robots' | 'Mini-boss' | 'Boss', durationTicks: 60 }`, `onFail: 'end-run'`, Swarm `{ objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter', 'perch'], count: 100 }], spawn: { type: 'swarm', quotaByKind: { skitter: 72, perch: 28 }, volatileChance: 0.2, activeCap: { high: 20, low: 14 }, spawnIntervalTicks: 18 }, onClear: [] }`, Mini-boss `{ objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 3000 }], spawn: { type: 'boss', bossKind: 'mini-boss', start }, onClear: [{ type: 'collapse-hero-building', buildingIndex: 0 }] }`, Boss `{ objectives: [{ type: 'defeat-boss', bossKind: 'boss', hp: 9000, escalateAtHpFraction: 0.5, onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 1 }] }], spawn: { type: 'boss', bossKind: 'boss', start }, onClear: [] }` (HP initial values scaled for the four-tank squad). `CITY_LEVEL.collision.blockers` is `[]`; `CITY_LEVEL.assets` is `{ textures: ['asphalt', 'concrete', 'facade'], models: [], audio: [] }`; hero building 2 has `collapse: 'on-damage'`, buildings 0/1 `'phase-effect'`. `PVE_MODE` = `{ id: 'pve', kind: 'pve', displayName: 'PvE', participants: { min: 1, max: 4, aiFill: true, teams: false, allowedControls: ['local-human', 'ai'] }, friendlyFire: false, winCondition: 'complete-level', scoring: 'pve', phases: 'level-default' }`. `createSquadParticipants()` returns `[{ id: 'p0', slot: 0, control: 'local-human', teamId: 'squad' }, { id: 'p1', slot: 1, control: 'ai', displayName: 'Alpha', teamId: 'squad' }, { id: 'p2', slot: 2, control: 'ai', displayName: 'Bravo', teamId: 'squad' }, { id: 'p3', slot: 3, control: 'ai', displayName: 'Charlie', teamId: 'squad' }]`; `CITY_LEVEL.allyStarts` has three in-bounds positions near `tankStart`. `TuningConfig` holds tank speeds/turn rate/radius, HP, respawn/penalty ticks, lock half-angle/range, weapon stats/ammo/cadence, enemy/boss stats, attack timings, pickup radius/TTL/heal, Rotary kill milestones, and destructible HP; intro duration comes from each phase definition. Exact city environment/camera strings, asset colours, prop/building coordinates/HP/fracture counts are builder choices within the spec.

- [ ] **Step 1: Write failing definition tests**

```ts
// test/unit/cityLevel.spec.ts
it('defines the three-phase city run', () => {
  expect(CITY_LEVEL.id).toBe('city')
  expect(CITY_LEVEL.phases.map(p => p.id)).toEqual(['swarm', 'mini-boss', 'boss'])
  expect(CITY_LEVEL.phases[0]).toMatchObject({ kind: 'swarm', timerSec: 90, objectives: [{ type: 'destroy-quota', count: 100 }], spawn: { type: 'swarm', quotaByKind: { skitter: 72, perch: 28 } } })
  expect(CITY_LEVEL.phases[0].onClear).toEqual([])
  expect(CITY_LEVEL.phases[1]).toMatchObject({ kind: 'boss', timerSec: 60, objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 3000 }], onClear: [{ type: 'collapse-hero-building', buildingIndex: 0 }] })
  expect(CITY_LEVEL.phases[2]).toMatchObject({ kind: 'boss', timerSec: 90, objectives: [{ type: 'defeat-boss', bossKind: 'boss', hp: 9000, escalateAtHpFraction: 0.5, onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 1 }] }], onClear: [] })
  expect(CITY_LEVEL.phases[0].spawn.type === 'swarm' && CITY_LEVEL.phases[0].spawn.quotaByKind.skitter + CITY_LEVEL.phases[0].spawn.quotaByKind.perch).toBe(100)
  expect(CITY_LEVEL.collision.blockers).toEqual([])
  expect(CITY_LEVEL.assets.textures).toEqual(['asphalt', 'concrete', 'facade'])
  expect(CITY_LEVEL.heroBuildings.filter(b => b.collapse === 'on-damage')).toHaveLength(1)
  expect(CITY_LEVEL.allyStarts).toHaveLength(3)
  expect(createSquadParticipants().map(p => [p.id, p.control, p.displayName])).toEqual([['p0', 'local-human', undefined], ['p1', 'ai', 'Alpha'], ['p2', 'ai', 'Bravo'], ['p3', 'ai', 'Charlie']])
  expect(PVE_MODE).toMatchObject({ id: 'pve', kind: 'pve', participants: { min: 1, max: 4, aiFill: true, teams: false, allowedControls: ['local-human', 'ai'] }, friendlyFire: false, winCondition: 'complete-level', scoring: 'pve', phases: 'level-default' })
})
```

- [ ] **Step 2: Run and confirm failure**, then implement `types.ts`, `config.ts`, `city.ts`, `pve.ts` and the `makeTestLevel` fixture. All numeric values from the spec/global constraints live in `DEFAULT_TUNING`/definitions; nothing in future logic may hard-code them.
- [ ] **Step 3: Verify** `npx vitest run --project unit test/unit/cityLevel.spec.ts` passes and `npx nuxt typecheck` stays clean.
- [ ] **Step 4: Commit** `git add app/game test/unit vitest.config.ts && git commit -m "feat: add game types and city definitions"`.

---

### Task 3: Credits manifest, credits/licences pages and how-to-play

**Files:**
- Create: `app/data/credits.ts`, `app/utils/credits.ts`
- Modify: `app/pages/{credits,licences,how-to-play,index}.vue`, `app/components/site/SiteFooter.vue`
- Test: `test/unit/credits.spec.ts`, `test/nuxt/creditsPages.nuxt.spec.ts`

**Interfaces:**
- `CreditCategory = 'original' | 'library' | 'service' | 'model' | 'texture' | 'audio' | 'font-ui'`; (`service` is for self-hosted Umami/GlitchTip/PostgreSQL/Caddy added in Tasks 15–16 and shown in a "Self-hosted services" section of `/licences`.) `CreditEntry = { id; category; title; creator?; sourceUrl?; licence; licenceUrl; changes?; usedIn?: string[]; attributionText?; buildOnly?: boolean; localPath?: string }`.
- `CREDITS: CreditEntry[]`; `validateCredits(entries, opts?: { requireAttribution?: boolean; fileExists?: (localPath: string) => boolean }): string[]` returns error strings (duplicate/malformed id, empty title/licence/licenceUrl, CC-BY without attribution text, buildOnly marked shipped, missing `localPath`/missing file). `app/utils/credits.ts` stays browser-safe: no `node:fs` import; tests inject `fileExists`.
- Initial CREDITS: original work entries (code MIT, original assets CC BY 4.0), libraries (Nuxt, Vue, Three.js, Vite, TypeScript build-only 6.0.3, `vue-tsc` build-only 3.4.5, `@types/node` build-only 26.6.12, VueUse core/nuxt 15.1.0, Vitest 5.1.2, `@nuxt/test-utils` 4.5.0, `@vue/test-utils` 2.6.0, `happy-dom` 21.0.4) with the checked MIT/Apache-2.0 licences from the spec/framework licence notes.

- [ ] **Step 1: Write failing unit and Nuxt tests**

```ts
// test/unit/credits.spec.ts
it('accepts the manifest and reports each kind of error', () => {
  expect(validateCredits(CREDITS)).toEqual([])
  expect(validateCredits([...CREDITS, { ...CREDITS[0] }])).toContain('duplicate id: ' + CREDITS[0].id)
  expect(validateCredits([{ ...CREDITS[0], id: 'x', licenceUrl: '' }])).toContain('missing licenceUrl: x')
  expect(validateCredits([{ ...CREDITS[0], id: 'y', licence: 'CC-BY-4.0', attributionText: '' }], { requireAttribution: true })).toContain('missing attributionText: y')
  expect(CREDITS.map(c => c.id)).toEqual(expect.arrayContaining(['nuxt', 'three', 'vitest']))
})
```
Nuxt test: mount `/credits` → headings include "Credits" and "Three.js"; mount `/licences` → "Licences", "Libraries", MIT and Apache-2.0 visible; mount `/how-to-play` → text mentions Forward, Reverse, Left, Right, Fire, and "auto-lock"/central field; no free-text claim.

- [ ] **Step 2: Run and confirm failures**, implement manifest/validation and pages. `/credits` groups entries by category with creator/source/licence links and attribution text; `/licences` lists categories, version/licence badges, changes and licence links; empty future categories show "None yet" only if kept in the category list. Make links open externally with `rel="noopener noreferrer"`.
- [ ] **Step 3: Verify** unit + Nuxt tests pass; `/credits` and `/licences` are linked from header/footer and landing page.
- [ ] **Step 4: Commit** `git add app/data app/utils app/pages app/components/site test && git commit -m "feat: add credits and licences pages"`.

---

### Task 4: Local profile, callsign picker, avatars and settings

**Files:**
- Create: `app/types/persistence.ts`, `app/data/callsigns.ts`, `app/data/avatars.ts`, `app/utils/profile.ts`, `app/utils/settings.ts`, `app/composables/useProfile.ts`, `app/composables/useSettings.ts`
- Create: `app/components/game/{AvatarView,AvatarPicker,CallsignPicker,ProfileEditor}.vue`
- Test: `test/unit/profile.spec.ts`, `test/unit/settings.spec.ts`, `test/nuxt/profileEditor.nuxt.spec.ts`

**Interfaces:**
- `NameSelection = { kind: 'preset'; nameId: string } | { kind: 'custom'; text: string }`; `AvatarSelection = { kind: 'preset'; presetId: string } | { kind: 'photo'; imageId: string }`; `PlayerProfile = { schemaVersion: 1; name: NameSelection; avatar: AvatarSelection }`. The union variants are declared now as the future seam, but the first release's normaliser/UI only creates and accepts `preset` values: stored `custom`/`photo` values fall back to the default preset (no text input/camera/photo storage exists yet). `resolveDisplayName` and `AvatarView` still switch on `kind` so future variants can be added without changing their callers; for `photo` in this release `AvatarView` renders the default preset icon as a safe fallback.
- `CALLSIGNS`: 8 entries with ids/labels `captain/Captain`, `gunner/Gunner`, `commando/Commando`, `bob/Bob`, `ace/Ace`, `rookie/Rookie`, `wrench/Wrench`, `sparks/Sparks`; default `captain`.
- `AVATARS`: 8 original presets `bolt`, `gear`, `star`, `shield`, `antenna`, `flame`, `wrench`, `chevron` with labels, accent colour and inline SVG paths; default `bolt`.
- `normalizeProfile(raw: unknown): PlayerProfile` (unknown ids/missing/corrupt fields fall back, never throws); `resolveDisplayName(profile): string`.
- `useProfile()` (shared composable, `useLocalStorage` key `tank-game:v1:profile`) returns `{ profile, displayName, setCallsign(id), setAvatar(id) }`; `useSettings()` (key `tank-game:v1:settings`) returns `{ settings, setSfxVolume, setMusicVolume, setReducedMotion, setQuality, resetSettings }`. `GameSettings = { schemaVersion: 1; sfxVolume: number; musicVolume: number; reducedMotion: boolean; quality: 'auto' | 'high' | 'low' }`, defaults `{ 0.7, 0.5, false, 'auto' }`.
- Components: props/emits with `v-model` (`modelValue` + `update:modelValue`) for pickers; `ProfileEditor` renders avatar button grid and callsign chips/buttons — no `<input>`.

- [ ] **Step 1: Write failing unit tests** covering: 8 callsigns include Captain, Gunner, Commando, Bob; invalid preset name/avatar ids, unsupported `{ kind: 'custom' }` / `{ kind: 'photo' }` values and non-object input normalize to the default preset profile (never throw); `resolveDisplayName` returns `Captain` for the default and returns fallback/normalized text for a future `custom` value if passed directly; settings clamp volumes to 0–1, reject NaN, fall back quality to `auto`, and ignore unknown fields.

- [ ] **Step 2: Write failing Nuxt test** mounting `ProfileEditor`: there is no textbox; clicking "Gunner" and avatar "gear" updates the selected state, persists `tank-game:v1:profile` with `name: { kind: 'preset', nameId: 'gunner' }` / `avatar: { kind: 'preset', presetId: 'gear' }`, and `AvatarView` exposes an accessible label. Clear `localStorage` in `beforeEach`.

- [ ] **Step 3: Implement** data, normalisers, composables and original inline-SVG components. Pickers expose accessible button names; selected option has `aria-pressed`. `AvatarView` is the only place avatar art is rendered (future union seam). Update `CREDITS` with original avatar/callsign entries and re-run Task 3 tests.
- [ ] **Step 4: Verify** `npx vitest run --project unit test/unit/profile.spec.ts test/unit/settings.spec.ts test/unit/credits.spec.ts` and `npx vitest run --project nuxt test/nuxt/profileEditor.nuxt.spec.ts` pass.
- [ ] **Step 5: Commit** `git add app/types app/data app/utils app/composables app/components/game test && git commit -m "feat: add local profile, preset callsigns/avatars and settings"`.

---

### Task 5: Local score book, repository contract and result mapping

**Files:**
- Create: `app/game/storage/scoreBook.ts`, `app/game/storage/scoreRepository.ts`, `app/utils/runResult.ts`, `app/composables/useScores.ts`
- Test: `test/unit/scoreBook.spec.ts`, `test/unit/runResult.spec.ts`, `test/nuxt/useScores.nuxt.spec.ts`

**Interfaces:**
- `RunResult = { id: string; levelId: string; mode: string; rulesVersion: string; outcome: 'win' | 'run-over'; score: number; phaseReached: string; kills: number; durationMs: number; deaths: number; allyDeaths: number; createdAt: string; alias: string; avatar: AvatarSelection }` (`deaths` = local player only; `allyDeaths` = total AI wingman knockouts). `ScoreBoard`, `ResultsOverlay`, `GameHud` and `GameStage` all pass `result.avatar` / `profile.avatar` directly to `AvatarView`'s `avatar: AvatarSelection` prop; no string↔object conversion lives in UI components.
- `ScoreBook = { schemaVersion: 1; results: RunResult[] }`; `parseScoreBook(raw: unknown): ScoreBook`; `recordRun(book, result): { book: ScoreBook; personalBest: boolean; rank: number }`; `listTop(book, levelId, rulesVersion, limit = 10): RunResult[]`; `getBest(book, levelId, rulesVersion): RunResult | null`.
- Sort: score desc, then durationMs asc, then createdAt asc, then id asc; keep at most 50 results in the book; top list filters levelId + rulesVersion. `personalBest` is true only when the new score is strictly greater than the previous best (same level/rulesVersion); ties are not personal best.
- `ScoreRepository` interface with async `getBest(levelId)`, `listRecent(levelId, limit?)`, `save(result): Promise<{ personalBest: boolean; rank: number }>`; `useScores()` implements it with `useLocalStorage` (`tank-game:v1:scores`) and returns `{ top, best, save, reset }` where `top(levelId)`/`best(levelId)` are computed views for `rulesVersion = '1'`.
- `buildRunResult(summary: RunSummary, profile: PlayerProfile, opts: { levelId: string; mode: string; now?: Date; id?: string }): RunResult`: maps `summary.outcome/score/phaseId/kills/durationTicks/deaths/allyDeaths` → fields (allyDeaths defaults to 0 for older test summaries); `alias = resolveDisplayName(profile)`, `avatar = profile.avatar.kind === 'preset' ? profile.avatar : { kind: 'preset', presetId: DEFAULT_AVATAR_ID }` (first release only stores preset profiles; future kinds fall back safely), default `now = new Date()`, id from `crypto.randomUUID()` with a timestamp/random fallback; `levelId` and `mode` default from definition ids.

- [ ] **Step 1: Write failing unit tests** for sorting/tie-breaks, top-10 limit, level/rules filtering, 50-result cap, corrupt/old data fallback, personalBest strict/non-strict, and `buildRunResult` mapping with fixed date/id.
- [ ] **Step 2: Write failing Nuxt test** for `useScores` inside a mounted test component: no scores initially; save a losing run and a winning run; top order and best update; persists under `tank-game:v1:scores` across remount; `reset()` clears.
- [ ] **Step 3: Implement** pure score book + composable and result mapper.
- [ ] **Step 4: Verify** unit + Nuxt tests pass.
- [ ] **Step 5: Commit** `git add app/game/storage app/utils/runResult.ts app/composables/useScores.ts test && git commit -m "feat: add local score book and run result mapping"`.

---

### Task 6: Deterministic simulation foundation and phase lifecycle

**Files:**
- Create: `app/game/state.ts`, `app/game/rng.ts`, `app/game/systems/movement.ts`
- Modify: `app/game/types.ts`, `test/unit/helpers/testLevel.ts`
- Test: `test/unit/rng.spec.ts`, `test/unit/sim/lifecycle.spec.ts`, `test/unit/sim/movement.spec.ts`

**Interfaces:**
- `GameSim`:
```ts
export type GameSimOptions = { level: LevelDefinition; mode: GameModeDefinition; participants: Participant[]; seed?: number; quality?: QualityLevel; tuning?: Partial<TuningConfig> };
export class GameSim {
  constructor(options: GameSimOptions);
  step(commands?: Readonly<Record<string, InputCommand>>): SimEvent[];
  getSnapshot(): SimSnapshot;
  getHud(): HudSnapshot;
  getResult(): RunSummary | null;
}
```
- `SimSnapshot` (plain, serialisable): `{ tick, phaseIndex, phase: SimPhase | null, tanks: TankSnapshot[], enemies: EnemySnapshot[], projectiles: ProjectileSnapshot[], pickups: PickupSnapshot[], destructibles: DestructibleSnapshot[], hazards: HazardSnapshot[], score, ended, result }`. `HazardSnapshot = { id: EntityId; shape: 'circle'; x: number; z: number; radius: number }` (telegraphed danger areas for wingman dodging + renderer; always `[]` in Task 6, populated from Task 8 boss telegraphs, with tests able to inject fixtures in Task 7B). Tank fields: `participantId, role: 'player' | 'ally', displayName, x, z, heading, hp, maxHp, alive, respawnTicks, invulnTicks, weapon, ammo, lockTargetId`. Phase: `{ index, id, kind, stage: 'intro' | 'playing', title, timerTicks, quotaRemaining: number | null, bossHp: number | null, bossMaxHp: number | null }`.
- `HudSnapshot`: `{ score, phaseIndex, phaseCount, phaseKind, phaseLabel, stage: 'intro' | 'playing' | 'results', timerTicks, quotaRemaining, bossHp, bossMaxHp, tankHp, tankMaxHp, alive, weapon, ammo, lockTargetId, allies: { participantId, name, hp, maxHp, alive, respawnTicks }[] }` (one ally entry per AI wingman, in slot order Alpha/Bravo/Charlie).
- `RunSummary`: `{ outcome: 'win' | 'run-over'; score; phaseId; phaseIndex; kills; durationTicks; deaths; allyDeaths }` (`deaths` = local player; `allyDeaths` = AI wingman knockouts). `SimEvent` union starts with `phase-intro`, `phase-started`, `phase-cleared`, `run-ended`; other event members are added in Tasks 7, 7B and 8 without changing these fields.
- `SeededRng` (new `app/game/rng.ts`): `constructor(seed: number)` using mulberry32 (`state = (seed >>> 0) || 1`), `nextFloat(): number` in `[0,1)`, `int(minInclusive: number, maxExclusive: number): number`. `GameSim` creates exactly one `SeededRng` from `options.seed ?? 1` and passes it to every system that needs randomness (spawn positions, volatile rolls, boss attack offsets). **No file under `app/game/` used by the simulation may call `Math.random()`**; renderer/FX cosmetic randomness is allowed but must never feed back into simulation state. Identical seed + participant commands must yield byte-identical snapshots/events.
- Heading convention: `0` faces −Z; `forward = (sin(heading), -cos(heading))`; +X is right; right input increases heading. Movement is direct (no acceleration): forward 8 m/s, reverse 5 m/s, turn 90°/s; clamp tank centre to arena bounds minus tank radius. After the bounds clamp, resolve collision against every `level.collision.blockers` circle (push the tank out to `blocker.radius + tank.radius`; if movement is blocked on both axes keep the last valid position). City has no blockers, so this is a tested seam for future levels.
- Construction validation: `GameSim` accepts only configurations the first release implements — `mode.id === 'pve'`, `mode.kind === 'pve'`, `winCondition === 'complete-level'`, `scoring === 'pve'`, `phases === 'level-default'`, `onFail === 'end-run'`, known objective/spawn/effect types, at least one `local-human` participant, and participant controls `local-human` or `ai` (no `remote-human` yet); total participants must not exceed `mode.participants.max` (4), AI wingman count must match `level.allyStarts.length`, and IDs are unique. Unsupported values throw an Error with a clear English message rather than silently applying PVE rules. Unknown future fields on mode configs may be ignored only if they are inactive (`matchSettings`).
- Tank seeding: one tank per participant — the local human at `level.tankStart` (heading 0), each AI wingman at its matching `level.allyStarts[i]` (heading 0). Task 6 treats missing commands for AI participants as neutral all-false input; Task 7B wires `WingmanController` so AI participants generate their own commands. All phase transitions/reset logic applies to every tank.
- Phase flow and deterministic tick order: constructor starts at `phases[0]` in `intro` with `introTicks = phase.intro.durationTicks` (city: 60). **Tick order:** (1) if ended, do nothing and return `[]`; (2) if in `intro`, decrement `introTicks`; when it reaches 0 set `stage = 'playing'`, `timerTicks = timerSec * 60`, emit `phase-started`; do **not** process commands/combat on that same tick; (3) if `playing`, **first** decrement `timerTicks`; if it is now 0, set `ended`, result `run-over`, emit `run-ended` and stop processing this tick (so timeout always wins a same-tick tie); (4) otherwise apply commands/movement, then combat/systems in a documented fixed order, then check objective completion. Phase objective completion awaits Task 7; provide an internal `completePhase()` used when the objective system lands. On phase clear: add time bonus `Math.floor(timerTicks / 60) * 10`; add the 250 phase-clear bonus only for non-final phases (Swarm, Mini-boss — never for the boss phase); restore every squad tank's HP to max, reset each tank's weapon to cannon and place it back at its own start position (`tankStart` for the local human, `allyStarts[i]` for each wingman) with heading 0, clear enemies/projectiles/pickups; if another phase remains, advance to its intro and emit `phase-cleared` then `phase-intro`; if the final phase was cleared, emit `phase-cleared` (with `clearBonus: 0`) then emit `run-ended` with the win result including the 1000 win bonus. During `intro`, `results` and after `ended`, no commands/movement/combat/timers advance.
- `makeTestLevel` provides a short-timer swarm-only and mixed phase fixture with overridable quota/HP/timers.

- [ ] **Step 1: Write failing RNG and lifecycle tests:** `new SeededRng(42)` produces the same sequence twice, a different seed differs, `int(min,max)` stays in range; intro blocks forward movement and does not advance timer; the step that brings `introTicks` to 0 emits `phase-started` with full timer and still does not move the tank until the next step; timer expiry at the top of a playing tick returns Run Over with the correct phase id; `getResult()` is null before end and populated after; `getHud()` matches snapshot. A source-scan test in `rng.spec.ts` asserts no `Math.random(` text appears in sim files (excluding `render/`/`engine.ts`) and that the simulation-core files listed in Execution Notes import no `three`/`three/webgpu`/`vue`/`nuxt` or browser engine modules (they must stay runnable in plain Node for a future room server).
- [ ] **Step 2: Write failing movement tests:** after intro, 30 ticks of right turns heading by π/4; forward moves in the expected direction; reverse moves opposite; forward+turn curves; diagonal/opposite-input rules are deterministic; tank position clamps to arena edges; unknown participant ids in `commands` are ignored safely; with a `makeTestLevel` fixture containing one circular blocker the tank cannot enter it and slides/stops at the boundary.
- [ ] **Step 3: Implement** movement system and `GameSim` lifecycle with immutable-ish snapshot copies (renderer must not mutate sim state). Seed is stored for later systems.
- [ ] **Step 4: Verify** `npx vitest run --project unit test/unit/rng.spec.ts test/unit/sim/lifecycle.spec.ts test/unit/sim/movement.spec.ts` passes and typecheck is clean.
- [ ] **Step 5: Commit** `git add app/game test/unit && git commit -m "feat: add deterministic simulation foundation and phase lifecycle"`.

---

### Task 7: Auto-aim corridor, weapons, pickups and Swarm phase

**Files:**
- Create: `app/game/aiming.ts`, `app/game/scoring.ts`, `app/game/weapons.ts`, `app/game/systems/swarm.ts`
- Modify: `app/game/state.ts`, `app/game/types.ts`
- Test: `test/unit/aiming.spec.ts`, `test/unit/sim/swarm.spec.ts`, `test/unit/sim/weapons.spec.ts`, `test/unit/sim/tankLifecycle.spec.ts`, `test/unit/sim/determinism.spec.ts`

**Interfaces:**
- `selectLockTarget(args: { tank: TankSnapshot; enemies: EnemySnapshot[]; currentId: EntityId | null; tuning: TuningConfig }): EntityId | null`. Eligibility: enemy alive, horizontal distance > 0 and ≤ `LOCK_RANGE`, forward dot > 0, and `|bearingToEnemy| ≤ LOCK_HALF_ANGLE_RAD + asin(min(1, enemy.aimRadius / distance))`. Sticky current target stays if eligible. Otherwise choose eligible with smallest `|bearing|`; tie → nearest distance; tie → lowest id. No target behind. Corridor half-angle starts at `0.10` rad (~5.7°).
- `SimEvent` additions: `enemy-killed { id, kind, x, z, volatile, points }`, `shot-fired { ownerId, weapon, x, y, z }`, `explosion { x, y, z, radius }`, `pickup-spawned`, `pickup-collected { id, kind }`, `tank-damaged { participantId, hp }`, `tank-destroyed`, `tank-respawned`, `lock-changed { targetId }`.
- Weapons (from `DEFAULT_TUNING`): cannon damage 20, interval 20 ticks (3/s), infinite; rotary damage 8, interval 8 ticks (7.5/s), 150 ammo; siege-rocket damage 250, splash radius 4 m, 3 ammo, 48-tick cooldown, staggers bosses for 90 ticks. Squad projectiles (from any tank) home toward that tank's current locked aim point; without lock they travel straight ahead horizontally. Holding Fire fires on cadence; no Fire input → no shots. **Friendly fire is off:** projectiles and explosions owned by a squad tank never damage squad tanks (they damage enemies, destructibles, bosses).
- Swarm: consumes `phase.spawn` (`quotaByKind`, `volatileChance`, `activeCap`, `spawnIntervalTicks`) and uses `SeededRng` for spawn point selection and volatile rolls. Skitter (ground chaser, 20 HP, contact damage 10 on cooldown), perch (stationary at rooftop points, 20 HP, slow projectile 8 damage), volatile flag on skitter/perch (red, 25 points when self-killed, chain explosion radius 7 m, kills other enemies for normal points). Spawner yields exactly `quotaByKind.skitter + quotaByKind.perch` enemies (100 in city: 72 skitter, 28 perch) with active cap by quality; volatile variants count toward their base kind's quota; stops when the quota is met. The `destroy-quota` objective counts kills of listed enemy kinds (volatile variants included) until `count`; when all objectives are met, call `completePhase()`. Rotary drops at kill milestones (`[10, 25, 45, 65, 85]` in tuning) at the dead enemy's position. Pickups last 12 s (720 ticks); drive-over radius 2.5 m; **pickup collisions apply only to the local human tank** (AI wingmen never collect pickups); picking up same type adds ammo, different type replaces; +15 HP capped at max; pickup ignored while tank is dead. `step()` must reject/ignore non-PVE mode configs rather than silently applying PVE rules.
- Tank lifecycle (participant-aware): enemy damage reduces HP (invuln 60 ticks after hit/respawn); reaching 0 HP sets that tank dead and schedules its respawn. For the local human: increments `deaths` once, subtracts 300 ticks from the current phase timer (clamp at 0) and respawns 120 ticks later at `tankStart` with full HP, cannon and 60-tick invulnerability. AI wingman death/respawn differences are completed in Task 7B (300-tick respawn, no timer penalty, counted as `allyDeaths`). During respawn no movement/fire. The top-of-tick timer rule still applies: expiry during a respawn penalty ends the run as Run Over. Score values come only from `SCORE_VALUES`/`scoring.ts`.

- [ ] **Step 1: Write failing aiming tests** (on-axis target, target at 0.3 rad rejected, turning makes it eligible, sticky target retained, boss aimRadius eligible off-axis, behind rejected, tie-break lowest id).
- [ ] **Step 2: Write failing simulation tests:** swarm starts spawning only after intro; destroying quota enemies (one cannon hit per skitter) emits 250 clear + time bonus and advances to mini-boss intro; volatile chain kills and scores correctly; Rotary pickup milestone spawns, replacing/healing rules hold, same-type ammo adds, pickup while dead ignored; firing cadence and ammo depletion work; no Fire input produces no shot; enemy attack kills the local human tank after expected ticks, applies −5 s once, respawns after 2 s with cannon/full HP, ignores input while dead; squad projectiles/explosions do not damage squad tanks (friendly fire off); timer reaching 0 during respawn ends run as Run Over. Use `makeTestLevel` tiny fixtures for speed. In `determinism.spec.ts`, two `GameSim` instances with the same seed and identical command script produce identical `JSON.stringify(snapshot)` and event arrays over at least 300 ticks; a different seed changes the swarm spawn/volatile sequence; no sim source calls `Math.random`.
- [ ] **Step 3: Implement** aiming, scoring, objective checks for `destroy-quota`, swarm system, projectile/pickup logic in `state.ts`, using `SeededRng` for all randomness. Remember Review Focus tests 1 and 3.
- [ ] **Step 4: Verify** all four test files + prior unit tests pass.
- [ ] **Step 5: Commit** `git add app/game test/unit && git commit -m "feat: add auto-aim, weapons, pickups and swarm phase"`.

---

### Task 7B: AI wingmen — deterministic WingmanController, squad behaviour and ally lifecycle

**Files:**
- Create: `app/game/ai.ts`
- Modify: `app/game/state.ts`, `app/game/types.ts`, `app/game/config.ts`, `app/game/levels/city.ts`
- Test: `test/unit/ai.spec.ts`, `test/unit/sim/wingmen.spec.ts`; extend `test/unit/sim/determinism.spec.ts` and `test/unit/cityLevel.spec.ts`

**Interfaces:**
- `WingmanController` (`app/game/ai.ts`, plain TS, deterministic, no Math.random/network/ML): `constructor(opts: { tuning: TuningConfig; rng: SeededRng })`; `computeCommand(args: { participantId: string; tank: TankSnapshot; player: TankSnapshot; tanks: TankSnapshot[]; enemies: EnemySnapshot[]; hazards: HazardSnapshot[]; arena: { width: number; depth: number }; tick: number }): InputCommand` (internal helper type may be simplified; the controller only emits the 5 control booleans; pause always false). It uses the sim's single `SeededRng` for any tie-break/hesitation jitter, never `Math.random`.
- `TuningConfig` gains a `wingman` block (initial values in `DEFAULT_TUNING`, tune in playtests): `respawnTicks: 300`, `reactionTicks: 18` (delay before firing on a fresh lock), `retargetTicks: 60` (minimum ticks before voluntarily switching target, unless the current target dies or leaves eligibility), `formationOffsets: [{ x: -4, z: 3 }, { x: 4, z: 3 }, { x: 0, z: 7 }]` (player-local left/right/rear), `separation: 2.5` m, `edgeMargin: 2` m, `turnGain`/steering constants. Wingmen have no stat boosts: same 100 HP, speed, turn rate, Cannon damage/cadence, lock corridor and range as the player.
- Behaviour loop (priority order each tick):
  1. If tank is dead/respawning: return all-false command; sim handles respawn timer.
  2. **Hazard avoidance first:** if the tank is inside any `hazards` circle (telegraph landing zone/shockwave/sweep area), choose a deterministic escape direction (straight out of the nearest hazard edge, clamped to arena, avoiding blockers/other tanks) and drive there instead of attacking.
  3. **Target selection:** pick a priority enemy that is alive — active boss (`mini-boss`/`boss`) > marked `volatile` skitter/perch > nearest enemy (tie-break lowest id); respect `retargetTicks` stickiness. No enemies/hazards → formation mode.
  4. **Attack steering:** compute bearing to the chosen enemy's aim point (enemy `aimRadius` + same bearing math as `aiming.ts`); left/right steer the hull to bring the enemy inside the tank's own lock corridor; forward when the target is beyond a small stop distance and roughly aligned, reverse only when too close/overshooting. Fire is held only while the tank's own `lockTargetId` is non-null and the lock has persisted `reactionTicks` (no lock → no shots; the sim's `selectLockTarget` for each tank gives `lockTargetId`).
  5. **Formation mode:** drive toward the wingman's role-relative offset slot near the player (rotated by player heading, clamped to arena bounds, avoiding blockers and keeping `separation` from other squad tanks); turn hull toward the player's heading when near the slot; never fire without a lock. It does not park in the player's firing line.
- `GameSim` integration: in `step(commands?)`, for every participant with `control: 'ai'`, if `commands[participantId]` is omitted the sim calls `WingmanController.computeCommand(...)` with the current state and feeds the result into the same movement/aiming/weapon pipeline as the human. Explicit commands for an AI participant (tests/future remote override) still win. Tick order in Task 6 is amended to: (1) timer/end checks; (2) fill missing AI commands; (3) apply commands/movement; (4) aiming/combat/systems; (5) objectives. Every tank has its own lock target, fire cadence and projectiles; wingmen never use pickup weapons and stay on Cannon.
- Team rules: wingman kills/damage count toward `destroy-quota`, boss HP and score exactly like the player's; wingman projectiles/explosions can trigger Volatile chain reactions; wingman shots/explosions never damage squad tanks; pickups collide with local human only; enemy attacks/contact damage can hit wingmen. Wingman 0 HP: tank dead, `allyDeaths++`, emit `tank-destroyed { participantId }`, respawn after `wingman.respawnTicks` (300) at its own `allyStarts[slot-1]` with full HP, Cannon and 60-tick invulnerability, emit `tank-respawned { participantId }`; **no phase-timer penalty and no increment of `deaths`**. Player death retains −300 ticks / 120 ticks. `RunSummary.allyDeaths` and `HudSnapshot.allies` are populated from live tanks (slot order, names Alpha/Bravo/Charlie). Phase clear resets all four tanks as in Task 6.
- City `allyStarts`: three in-bounds positions near `tankStart` (left, right, rear-centre) clear of blockers and hero buildings.

- [ ] **Step 1: Write failing controller unit tests (`test/unit/ai.spec.ts`):** fixed seed gives identical commands across two controllers; enemy straight ahead within corridor → fire held once lock persists `reactionTicks` and forward set; enemy behind/outside corridor → turns toward it and does not fire until locked; target priority boss > volatile > nearest with lowest-id tie-break; `retargetTicks` stickiness; no enemies → steers toward role offset relative to player; tank inside a `hazards` circle steers out (and does not fire that tick); steering keeps tank inside arena and away from a blocker circle; wingmen in different slots choose different formation slots; dead tank returns all-false command.
- [ ] **Step 2: Write failing squad simulation tests (`test/unit/sim/wingmen.spec.ts`):** with `makeTestParticipants(3)` and `makeTestLevel`, `GameSim` seeds 4 tanks at `tankStart`/`allyStarts` and fills AI commands automatically (no `commands` passed); over a scripted fixture wingmen lock, fire and kill enemies, and those kills reduce `quotaRemaining`, advance the phase and add score identically; wingmen deal boss damage and can trigger a volatile chain; friendly fire off (place a wingman directly in front of the player's locked shot and assert ally HP unchanged); a pickup passed over by only a wingman is not collected and remains, then the player collects it; wingman death increments `allyDeaths`, not `deaths`, leaves timer unchanged, respawns at its own start after 300 ticks with full HP/Cannon, and emits `tank-destroyed`/`tank-respawned` with its `participantId`; player death still −5 s / 120 ticks; phase clear restores all four tanks; `getHud().allies` has 3 entries with correct HP/alive/respawnTicks; `getResult().allyDeaths` matches. Extend `determinism.spec.ts`: two 4-tank sims with same seed and only `p0` commands produce identical snapshots/events over 300+ ticks.
- [ ] **Step 3: Implement** `ai.ts`, integrate automatic AI command filling and ally lifecycle/team rules into `state.ts`, add `wingman` tuning and city `allyStarts`; keep all existing single-participant tests passing via `makeTestParticipants(0)` fixtures. Update Task 2 `cityLevel.spec.ts` assertions if tuning/allyStarts shapes change.
- [ ] **Step 4: Verify** `npx vitest run --project unit` passes (including new `ai.spec.ts`, `wingmen.spec.ts`, determinism) and typecheck is clean.
- [ ] **Step 5: Commit** `git add app/game test/unit && git commit -m "feat: add deterministic AI wingmen and four-tank squad rules"`.

---

### Task 8: Mini-boss, boss, destructibles and complete-run scoring

**Files:**
- Create: `app/game/systems/bosses.ts`, `app/game/systems/destruction.ts`
- Modify: `app/game/state.ts`, `app/game/types.ts`, `app/game/config.ts`
- Test: `test/unit/sim/bosses.spec.ts`, `test/unit/sim/destruction.spec.ts`, `test/unit/sim/fullRun.spec.ts`

**Interfaces:**
- Boss phases consume the phase's `spawn` (`type: 'boss'`), `objectives` (`defeat-boss`), timer and tuning. Mini-boss: HP 3000, body aim radius large (~4 m), aim point at height ~5 m. Boss: HP 9000, two phases at ≤50% HP (HP values are initial tuning for the four-tank squad; tests use tiny overrides). Boss HP/damage is reduced by all squad tanks' shots/explosions. At boss phase start and at HP thresholds (`66%`, `33%` mini; `50%`, `25%` boss) a Siege Rocket pickup spawns once per threshold (avoid duplicate drops on repeated damage ticks). Siege Rocket hits stagger the boss for 90 ticks, interrupting its current wind-up. Defeating the boss completes the `defeat-boss` objective (all objectives in the phase must be met before `completePhase()`).
- Attack scripts are tuning-driven cycles of telegraphed attacks: at wind-up start each attack picks a living squad tank as its anchor using `SeededRng` (uniform across living squad tanks), then marks the danger area(s) and damages any squad tank inside when it resolves. Mini-boss — frontal wrecking-ball sweep, rubble lob landing circles, close-range stomp shockwave; boss — expanding shockwave slam, multi-circle debris barrage, crane-arm sweep with one safe side; phase 2 shortens intervals and adds one extra debris circle. While a telegraph is active its danger area is published in `SimSnapshot.hazards` (so wingmen dodge via Task 7B and the renderer draws the markers). Every attack has a wind-up ≥ 45 ticks and is dodgeable by driving out of the marked area; no attack is unavoidable/instant. Damage numbers live in `DEFAULT_TUNING`.
- Destructibles: props from `level.props` (HP from def, +5 score on destruction); hero buildings from `level.heroBuildings` with HP/fracture metadata. Execute `PhaseEffect` entries generically: `phase.onClear` effects fire once when that phase clears (city mini-boss: building 0), and `objective.onEscalate` effects fire once when HP crosses `escalateAtHpFraction` (city boss 50%: building 1). Hero building 2 uses `collapse: 'on-damage'` and collapses when its HP reaches 0 from any squad tank's shot/explosion (no 25% boss trigger). Each collapse happens once and awards +200. Squad shots/explosions (player or wingmen) can also destroy props. Emit `prop-destroyed` / `building-collapsed`. Reject definitions with unsupported effect types at sim construction.
- On boss death: add boss bonus 3000, time bonus `floor(timerTicks/60)*10`, win bonus 1000, and **no 250 boss phase-clear bonus**; set result win (all phase/time/boss/win bonuses included) and emit `phase-cleared` with `clearBonus: 0` then `run-ended` (no next intro). On boss timer expiry: Run Over; no win bonuses. Score table matches spec §6.6 (drone 10, volatile own kill 25, prop 5, hero 200, mini-boss 1000, boss 3000, phase clear 250 for Swarm and Mini-boss only, time bonus 10/whole second, win 1000).

- [ ] **Step 1: Write failing boss tests:** mini-boss spawns with HP 3000/aim radius (tiny override HP in fast tests); attacks fire after wind-up and are dodgeable (standing in/out of area assertions); active telegraphs appear in `snapshot.hazards` and clear on resolution; attack anchor targets a living squad tank deterministically (same seed → same anchor); wingman dodges the telegraphed area in a squad fixture; Siege Rocket stagger interrupts attack; drops at thresholds occur once; boss phase 2 triggers exactly at 50% and emits building collapse; killing boss yields win result with exact score; timer expiry yields run-over without win/boss bonus.
- [ ] **Step 2: Write failing destruction/full-run tests:** prop shoot/explosion destroys once and scores 5; phase `onClear`/`onEscalate` effects collapse the configured building exactly once (changing `buildingIndex` in a test fixture changes which building collapses — no hard-coded indices); the third hero collapses exactly when accumulated damage depletes its HP, not at a boss percentage; full fixture run driven only by `step(commands)` (auto-turn/auto-fire helper inputs where needed) reaches win with expected total score (including **no** 250 bonus at the boss) and event sequence; a run that lets the timer expire yields Run Over with the right phaseReached. Cover Review Focus 2 (clear vs timeout ordering) and determinism after bosses (same seed + commands → identical events).
- [ ] **Step 3: Implement** boss attack state machines, drop thresholds, data-driven phase/objective effects, destructible HP/triggers and final scoring. Document the deterministic tick order in `state.ts` before coding. On clear, fire `onClear` effects before cleanup; on boss escalation, fire `onEscalate` once at the crossing tick.
- [ ] **Step 4: Verify** all unit tests pass (`npm run test:unit`).
- [ ] **Step 5: Commit** `git add app/game test/unit && git commit -m "feat: add bosses, destructibles and full-run scoring"`.

---

### Task 9: Input manager, fixed-step loop and browser Game facade

**Files:**
- Create: `app/game/input.ts`, `app/game/loop.ts`, `app/game/engine.ts`
- Test: `test/unit/loop.spec.ts`, `test/unit/input.spec.ts`, `test/unit/engine.spec.ts`, `test/nuxt/inputManager.nuxt.spec.ts`

**Interfaces:**
- `InputManager`: `constructor(opts?: { target?: EventTarget; gamepadProvider?: () => (Gamepad | null)[]; now?: () => number })`; `attach()`, `detach()`, `poll(): { command: InputCommand; pausePressed: boolean; device: 'keyboard' | 'touch' | 'gamepad' }`, `setTouch(action: InputAction, pressed: boolean)`, `clear()`.
  - Keyboard: W/↑ forward, S/↓ reverse, A/← left, D/→ right, Space/J fire, Esc/P pause. Left mouse/pointer on game canvas fires while held. Pause is edge-triggered (true once per press).
  - Gamepad: first connected pad; left stick or D-pad axes/buttons → movement; A (button 0) or right trigger (button 7 value > 0.5) → fire; Start (button 9) → pause. If disconnected, all pad inputs become false. Sticks use deadzone 0.35; up/down/left/right are digital booleans.
  - Touch state overrides/augments as OR with other sources; `clear()` releases all touch/pressed state (used on pause/blur/visibilitychange/pointercancel).
- `GameLoop`: `constructor(opts: { onTick: (tick: number) => void; onRender: (alpha: number) => void; now?: () => number; raf?: (cb: (t: number) => void) => number; cancelRaf?: (id: number) => void; maxFrameSeconds?: number })`; `start()`, `stop()`, `setPaused(paused: boolean)`, `isPaused()`, `isRunning()`. Fixed `SIM_DT`; clamp frame delta to `maxFrameSeconds` (default 0.25); while accumulator ≥ SIM_DT call `onTick`; call `onRender(accumulator / SIM_DT)` once per frame; when paused do not tick or advance accumulated time.
- `RuntimeRenderer`, `RuntimeAudio`, `RuntimeAdapters` interfaces exported from `engine.ts`:
```ts
export interface RuntimeRenderer { init(level: LevelDefinition, onProgress?: (fraction: number) => void): Promise<void>; sync(snapshot: SimSnapshot, events: SimEvent[]): void; render(alpha: number): void; resize(width: number, height: number, dpr: number): void; setQuality(q: QualityLevel): void; dispose(): void }
export interface RuntimeAudio { unlock(): Promise<void>; play(event: SimEvent): void; setVolumes(sfx: number, music: number): void; setMusic(active: boolean): void; dispose(): void }
export type RuntimeAdapters = { createRenderer(canvas: HTMLCanvasElement, opts: { quality: QualityLevel; reducedMotion: boolean; forceWebGL?: boolean }): RuntimeRenderer; createAudio(): RuntimeAudio };
```
- `Game` facade (browser only): `constructor(opts: { canvas: HTMLCanvasElement; quality: QualityLevel; reducedMotion: boolean; sfxVolume: number; musicVolume: number; adapters: RuntimeAdapters; callbacks: { onHud(h: HudSnapshot): void; onResult(r: RunSummary): void; onPause(paused: boolean): void; onLoading(progress: number | null): void } })`; methods `prepare(): Promise<void>`, `start()`, `restart()`, `pause()`, `resume()`, `setQuality(quality)`, `setVolumes(sfx, music)`, `setReducedMotion(value)`, `setTouch(action, pressed)`, `destroy()`. It constructs `GameSim` with `CITY_LEVEL`, `PVE_MODE`, `createSquadParticipants()` (player + three AI wingmen), an `InputManager`, `GameLoop`, the injected renderer/audio. `prepare()` calls `renderer.init(level, onProgress)` while forwarding `onLoading(progress)` (or `null` before init begins); it resolves when ready and rejects with a friendly English error message if init fails (the stage handles error/retry; no gameplay callback is needed). `start()` begins the prepared run; `restart()` recreates/reset the sim and begins immediately; each tick calls `sim.step({ p0: command })`, passes snapshot+events to renderer/audio, throttles `onHud` to every 6th tick (~10 Hz) plus immediate updates on phase change/pickup/result/lock change. Pause clears inputs, stops sim ticks and pauses/silences music; Resume unlocks audio and clears inputs. (`engine.ts` imports no renderer/audio implementation directly; Task 12's stage injects the real adapters and converts `prepare()` rejection into an error overlay with Retry.)

- [ ] **Step 1: Write failing loop tests** with injected fake clock/RAF: 4 frames of 0.05 s at 60 Hz produce 12 ticks; a 1 s stall is clamped to 0.25 s (15 ticks); pause stops ticks and resets accumulator; stop cancels scheduled frame; alpha is in [0,1).
- [ ] **Step 2: Write failing input and facade tests:** keyboard mapping incl. arrows/WASD/Space/J; pause edge once; opposite keys false-safe; gamepad deadzone, A/RT fire, Start pause, disconnect clears state; touch + keyboard merge; `clear()` releases stuck Fire/forward. In `engine.spec.ts`, use fake adapters and fake time/RAF to assert `prepare()` forwards renderer progress to `onLoading` and resolves; a rejecting fake renderer makes `prepare()` reject with the friendly message without starting the loop; `Game` steps the sim with a four-tank squad snapshot (4 tanks in `getSnapshot().tanks`, AI commands filled by the sim), forwards events to renderer/audio, throttles HUD to every 6th tick, pauses/resumes without ticking, and reports results once.
- [ ] **Step 3: Implement** `InputManager`, `GameLoop` and `Game` fully against `RuntimeAdapters`; no implementation is left as a stub. Task 9's own tests use fake adapters that record calls (sync/render/play/pause) to verify `Game`'s loop, HUD throttling, pause/resume and event forwarding; Task 12 injects the real renderer/audio adapters.
- [ ] **Step 4: Verify** unit + Nuxt tests pass (`test/unit/loop.spec.ts`, `test/unit/input.spec.ts`, `test/unit/engine.spec.ts`, `test/nuxt/inputManager.nuxt.spec.ts`).
- [ ] **Step 5: Commit** `git add app/game test && git commit -m "feat: add input manager, fixed-step loop and game facade"`.

---

### Task 10: Three.js renderer — procedural hero models, city scene, camera

**Files:**
- Create: `app/game/render/materials.ts`, `models.ts`, `cityScene.ts`, `renderer.ts`
- Test: `test/unit/render/models.spec.ts`, `test/unit/render/camera.spec.ts`

**Interfaces:**
- All renderer modules import Three.js from **`three/webgpu`** (not `three`) so the WebGPU node material system and `WebGPURenderer` share one build. Use built-in materials (`MeshStandardMaterial`, `MeshBasicMaterial`, etc.) and standard lights only — no `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, or WebGL-only `EffectComposer`/passes (see spec §8.9).
- `createMaterials(): GameMaterials` — shared `MeshStandardMaterial`s (player teal hull + cream accents, three distinct wingman accent colours, enemy reds/purples, city grey-blue, amber road, sky/fog colours); flat shading, no external textures yet.
- Model builders (pure Three.js object construction, no GPU context needed): `buildTank(variant: 'player' | 'ally', allyIndex?: 0 | 1 | 2)` (ally variants share the low-poly silhouette but have distinct cooler/lighter accent stripes + roof number/marker so the three wingmen read apart from the player and each other), `buildSkitter()`, `buildPerch()`, `buildConstructionWalker()`, `buildTowerWalker()`, `buildPickup(kind)`, `buildProjectile(kind)`, `buildHeroBuilding(index)`, `buildProp(index)`. Each returns `THREE.Group` with named child parts and `castShadow` only on hero meshes; low-poly budgets (tank ≤ 1500 triangles, drone ≤ 600, mini-boss ≤ 5000, boss ≤ 9000, building ≤ 1200). Use only primitives/custom BufferGeometry; no GLB asset dependency.
- `buildCityScene(level, materials): { group: THREE.Group; skyline: THREE.Group; collidersForVisualsOnly: THREE.Object3D[]; updateBuildingCollapse(index): void }` — ground roads/lanes/arena boundary, far skyline, streets/props/hero building placeholders based on level defs; diorama sits at y=0; far city beyond arena is non-colliding visual context.
- `GameRenderer implements RuntimeRenderer`: `constructor(canvas, opts: { quality: QualityLevel; reducedMotion: boolean; forceWebGL?: boolean })`; `init(level: LevelDefinition, onProgress?: (fraction: number) => void): Promise<void>`; `sync(snapshot: SimSnapshot, events: SimEvent[]): void`; `render(alpha: number): void`; `resize(width, height, dpr): void`; `setQuality(q)`; `dispose()`; `getBackendInfo(): { backend: 'webgpu' | 'webgl2' }`. `init` reports loading progress (0→1) through `onProgress`, constructs `new WebGPURenderer({ canvas, antialias: quality === 'high', forceWebGL: opts.forceWebGL === true })`, **awaits `renderer.init()`**, then reads `renderer.backend.isWebGPUBackend` to record and `console.info` the active backend (`'webgpu'` or `'webgl2'`). If WebGPU setup or `renderer.init()` fails it rejects with an Error containing a short English failure reason (stage shows error/retry); `WebGPURenderer` itself falls back to WebGL 2 automatically when `navigator.gpu` is unavailable. Creates scene, perspective camera behind/above the player's tank (smooth chase, slight look-ahead), lights, fog and city scene; maps snapshot **all four squad tanks** (player vs ally styling, alive/respawning visibility, muzzle/heading) plus enemies/pickups/projectiles/destructibles/hazard markers into pooled/instanced objects keyed by id; shows lock reticle/lock marker around the player's current lock target and a subtle central corridor guide; exposes `dispose()` to free geometries/materials/renderer. Camera follows the player tank's heading; tank sits lower-centre; fixed FOV tuned for a landscape viewport (roughly 16:9–20:9) with the lock corridor kept as a narrow central field.
- Camera helper `chaseCameraTarget(tank, aspect): { position: Vec3; lookAt: Vec3 }` is pure and unit-tested (behind heading, above, looks forward; landscape aspect handling for ~16:9 and ~20:9; no portrait gameplay camera).

- [ ] **Step 1: Write failing model/camera tests:** builders return groups with expected userData roles and finite bounding boxes; `buildTank('player')` and `buildTank('ally', 0|1|2)` differ in accent/material userData and each ally variant is distinguishable; tank position shifts with heading; triangle budget checks via approximate geometry counts (or documented constant); `chaseCameraTarget` places camera behind (+Z at heading 0) and look target ahead (−Z). A source check asserts renderer files import from `'three/webgpu'` and contain no `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` or `EffectComposer`. Three.js object/geometry creation works in Node; no GPU context needed.
- [ ] **Step 2: Implement** materials, models, city scene, camera helper and renderer sync/render using `WebGPURenderer` from `three/webgpu` (async `init()`, `forceWebGL` option, backend logging). Renderer must read only snapshots/events and never import sim internals beyond types.
- [ ] **Step 3: Verify** unit render tests + typecheck pass. Do a browser smoke check via temporary `/play` mount (or defer to Task 12): on a WebGPU-capable browser confirm the logged backend is `webgpu` (or the automatic fallback to `webgl2`), and separately open `/play?renderer=webgl` to confirm the forced WebGL 2 path; in both, `init` reports progress to 100 and resolves, player + three wingman tanks/city frame draw, and a simulated init failure rejects cleanly; report actual FPS and backend for each path.
- [ ] **Step 4: Commit** `git add app/game/render test/unit/render && git commit -m "feat: add procedural models, city scene and WebGPU renderer with WebGL 2 fallback"`.

---

### Task 11: Render FX, destruction spectacle, screen shake and quality scaling

**Files:**
- Create: `app/game/render/fx.ts`
- Modify: `app/game/render/renderer.ts`, `app/game/render/cityScene.ts`
- Test: `test/unit/render/fxPool.spec.ts`

**Interfaces:**
- `FxPool<T>` generic pool with fixed capacity, `acquire()`, `release(item)`, `activeCount`, `forEachActive`; units test that capacity is never exceeded and oldest/least-recent is recycled predictably.
- `FxSystem` (pure-ish logic + Three.js meshes owned by renderer): pooled explosions (expanding flash/sphere + sparks), debris chunks (gravity/ballistic, despawn after ~2 s), dust puffs, muzzle flashes, projectile tracers, ground scorch/crater decal rings (cap ~80, recycle oldest), screen-shake state (amplitude clamped; zero when `reducedMotion`), pickup beacon rings, lock-confirm flash. Consumes events: `shot-fired`, `explosion`, `enemy-killed`, `pickup-spawned`, `pickup-collected`, `tank-damaged`, `tank-destroyed`, `tank-respawned`, `boss-staggered`, `prop-destroyed`, `building-collapsed`.
- Quality scaling: high uses configured pools/particles, low uses ~50% particles/chunks and fewer lights/shadows; `setQuality` rebuilds/adjusts pools without recreating the scene.
- `cityScene.updateBuildingCollapse(index)` starts a deterministic timed collapse (tilt/slide + dust/chunk bursts) and leaves rubble visual at arena edge; no collision changes.

- [ ] **Step 1: Write failing pool tests** for capacity/recycling, expiry cleanup, and zero/negative capacity guard.
- [ ] **Step 2: Implement** pool/fx system and hook renderer event consumption + quality changes. Use pooled meshes/Points, not per-event geometry allocations. Respect reducedMotion for shake.
- [ ] **Step 3: Verify** pool tests pass; browser visual check with a scripted/quick session (explosions, pickup, building collapse, wingman hits/destruction) on high/low quality and on **both** the WebGPU backend and forced WebGL 2 (`?renderer=webgl`); note findings. No WebGL-only post-processing; FX must behave the same on both backends.
- [ ] **Step 4: Commit** `git add app/game/render test/unit/render && git commit -m "feat: add pooled FX, collapse visuals and quality scaling"`.

---

### Task 12: Playable `/play` stage, HUD, overlays, touch controls and audio

**Files:**
- Create: `app/game/audio.ts`, `app/composables/useGameSession.ts`, `app/components/game/{GameStage.client,GameHud,StartOverlay,PauseOverlay,ResultsOverlay,TouchControls,PhaseCard,ScoreBoard}.vue`
- Modify: `app/game/engine.ts` (wire real renderer/audio/input), `app/pages/play.vue`, `app/pages/index.vue`, `app/pages/how-to-play.vue`
- Test: `test/unit/audio.spec.ts`, `test/unit/session.spec.ts`, `test/nuxt/gameHud.nuxt.spec.ts`, `test/nuxt/gameOverlays.nuxt.spec.ts`, `test/nuxt/gameStage.nuxt.spec.ts`

**Interfaces:**
- `AudioManager`: `constructor(ctxFactory?: () => AudioContextLike | null)`; `unlock(): Promise<void>` (called on first Play tap/click); `play(event: SimEvent): void`; `setVolumes(sfx: number, music: number): void`; `setMusic(active: boolean): void`; `dispose(): void`. Uses original Web Audio synthesis (oscillators/noise) for cannon, rotary, rocket, explosions, lock beep, pickup, hit, phase/boss alarm, UI click, win/lose stinger and a quiet original looping arpeggio; no third-party audio files. No-ops safely when Web Audio is unavailable. SFX events map from sim events plus synthetic `'ui-click' | 'lock-on' | 'phase-start' | 'phase-clear'` names.
- `useGameSession` helpers: `summaryToRunResult(summary, profile, levelId, mode, rulesVersion, now?, id?)` wrapper around Task 5 mapper; `resolveQuality(setting, coarsePointer: boolean): QualityLevel` = `setting === 'auto' ? (coarsePointer ? 'low' : 'high') : setting`; `isForcedWebGL(query: Record<string, unknown>): boolean` = `query.renderer === 'webgl'` (QA flag for `/play?renderer=webgl`); `hudProps` mapping if useful. Tested in Node.
- `ScoreBoard.vue` props `{ results: RunResult[]; limit?: number; title?: string }`: renders local top scores with each rank, `AvatarView` bound to `result.avatar`, callsign/alias, score, outcome (Win/Run Over) and phase/time; empty state "No runs yet"; accessible list. Used on the landing page (all top 10 for level `city`) and toggled/openable from the Start overlay ("Top scores") and Results overlay via the same component.
- `GameHud.vue` props: `{ hud: HudSnapshot; profileName: string; avatar: AvatarSelection; onPause: () => void }`; renders score, countdown as `M:SS` (ceil seconds so 1 tick shows 0:01), phase label, Swarm "robots left" quota, boss HP bar, HP bar, weapon + ammo, avatar + callsign, **plus three compact ally chips from `hud.allies` (Alpha/Bravo/Charlie) each showing name + HP bar, or "Respawning Ns" when respawning/dead**, accessible labels.
- `StartOverlay.vue` props `{ bestScore: number | null; profile via composable; onPlay, onHowToPlay }` includes `ProfileEditor`, Play, How to Play link, best local score, "Top scores" toggle rendering `ScoreBoard` with the top results, sound toggle label, Credits/Licences links. `PauseOverlay.vue` (Resume, Restart, Settings values from `useSettings`, Quit). `ResultsOverlay.vue` props `{ result: RunResult; personalBest: boolean; rank: number; topResults: RunResult[]; onRetry; onHome }` shows WIN/RUN OVER, avatar+callsign, score, phase, kills, time, player deaths, **secondary squad line (`allyDeaths` e.g. "Wingmen down: N")**, NEW BEST badge, Retry/Home, and `ScoreBoard` for the local top list. `PhaseCard.vue` shows title while `stage==='intro'`.
- `TouchControls.vue` emits `touch(action, pressed)` for four D-pad buttons + Fire + pause; pointerdown/up/cancel/leave all release; `touch-action: none`; shown when `pointer: coarse` or last device is touch; hidden while start/paused/results overlays are open. Has accessible button labels.
- `GameStage.client.vue`: canvas + engine lifecycle (`onMounted` create Game after dynamic import; `onBeforeUnmount` destroy); state machine `loading | start | playing | paused | results | error`. On mount, call `await game.prepare()`; while loading show a blocking English loading overlay with `onLoading(progress)` → "Loading 42%" (or "Loading…" when null). If `prepare()` rejects, set `error` and show "Could not load the game." with a Retry button (dispose and recreate Game, call `prepare()` again) and a Home link. On Play: `game.start()` (after `audio.unlock()` success/attempt), state playing. On result: build `RunResult` via `useGameSession`, save via `useScores().save(runResult)`, refresh top list, show Results. Results Retry calls `game.restart()`; Quit/Home navigates to `/`; pause on on-screen pause button, `visibilitychange` hidden, window blur, and input manager pause edge; pause clears touch/held input. Touch handlers call `game.setTouch`. Auto-pause does not overwrite results or auto-resume. Layout `play.vue` uses `<ClientOnly><GameStage /></ClientOnly>` with fallback loading text. **Landscape-first stage CSS:** game fills a wide 16:9-or-wider viewport (desktop fills available window/site game frame; mobile landscape fills the screen with safe-area insets, no page scroll/zoom, `touch-action:none`), HUD overlays top, D-pad bottom-left and Fire bottom-right. A `useOrientationGuard` helper (or equivalent) watches `(orientation: portrait) and (pointer: coarse)` via `matchMedia`: when a touch device is portrait, auto-pause if playing, clear held/touch inputs and show a blocking "Rotate your device to landscape" overlay; when rotated back, hide the prompt but remain in the Pause overlay until the player taps Resume (never auto-resume). Desktop resizing down to a narrow window still shows the landscape layout (no mobile rotate prompt for fine pointers).

- [ ] **Step 1: Write failing audio tests** with a fake context: `unlock` creates/resumes only once; volumes clamp/apply; events schedule relevant voices without throwing after dispose; no-op when factory returns null. Write failing session tests for quality resolution and `isForcedWebGL` (`?renderer=webgl` → true, other/absent → false).
- [ ] **Step 2: Write failing Nuxt component tests:** HUD formats timer/quota/boss bar and shows avatar+callsign plus three ally chips with HP, and shows "Respawning Ns" for a downed wingman; Results renders all fields (including the wingmen-down line) and emits retry/home and includes the ScoreBoard; Pause emits resume/restart and updates settings; Start overlay has no textbox, can open profile editor, emits play, and "Top scores" reveals `ScoreBoard`; `ScoreBoard` renders rank, avatar, callsign and score from sample results and shows empty state with none; landing page shows the local top-10 board with avatar/callsign/score (spec §6.9); TouchControls pointerdown/up/cancel/leave emits release and Fire/forward. `gameStage.nuxt.spec.ts` mocks the engine module (no WebGL) and verifies: loading progress text, `prepare()` rejection shows English error + Retry which recreates the engine and retries, overlay transitions, `visibilitychange`-hidden while playing calls pause, pause/blur clears touch state (Review Focus 5), and mocked portrait+coarse matchMedia auto-pauses, shows the rotate overlay, clears touch input, and stays paused after returning to landscape. Unit tests for `useOrientationGuard`/orientation helper cover coarse vs fine pointer and landscape/portrait transitions.
- [ ] **Step 3: Implement** components, audio and stage wiring. `GameStage.client.vue` imports `GameRenderer` and `AudioManager`, builds the real `RuntimeAdapters` (passing `forceWebGL: isForcedWebGL(route.query)` into `createRenderer` so `/play?renderer=webgl` exercises the WebGL 2 fallback), injects them into `Game`, and awaits `game.prepare()` as above; component tests mock the engine module (do not instantiate WebGPU/WebGL). Ensure `.client.vue` is only loaded client-side. Add page copy for landing (Play, How to Play, best local score, local top scores via `ScoreBoard`, Credits/Licences) using `useScores`/`useProfile`; how-to-play content reflects controls/weapons/phases and the three AI wingmen (Alpha, Bravo, Charlie) who fight alongside the player.
- [ ] **Step 4: Verify** unit + Nuxt tests pass; run dev server and manually verify a full path in browser (start → intro → move/fire with wingmen → pause → resume → result overlay) on both the WebGPU backend and `/play?renderer=webgl`; fix issues.
- [ ] **Step 5: Commit** `git add app test && git commit -m "feat: add playable game stage, HUD, overlays, touch controls and audio"`.

---

### Task 13: Final CC0 textures, asset files and licence/credits ledger

**Files:**
- Create: `public/textures/{asphalt,concrete,facade}*.webp` (or `.jpg`), `public/licenses/{MIT.txt,Apache-2.0.txt,CC0-1.0.txt,CC-BY-4.0.txt,THIRD-PARTY-NOTICES.md}`, `scripts/generate-third-party-notices.mjs`
- Modify: `app/game/render/cityScene.ts` (load/apply textures), `app/game/render/renderer.ts` (load asset keys/progress), `app/data/credits.ts`, `package.json` (`"licences:notices": "node scripts/generate-third-party-notices.mjs"`), `test/unit/creditsAssets.spec.ts` (Node test using `node:fs`)
- Test: `test/unit/creditsAssets.spec.ts`

**Interfaces:**
- Selected textures must be verified CC0 from Poly Haven or ambientCG (or StockSnap CC0), seamless where possible, resized to 512 px, embedded in the repo under `public/textures/`. Each gets a `CreditEntry` with category `texture`, title, creator, direct source URL, `licence: 'CC0-1.0'`, `licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/'`, `changes: 'Resized to 512px, converted to WebP; applied as tiling material'`, `usedIn: ['city']`, `localPath`. The texture asset keys match `CITY_LEVEL.assets.textures`.
- `scripts/generate-third-party-notices.mjs` runs `npm ls --omit=dev --all --json`, walks the **full production dependency tree (direct + transitive)**, reads each installed package's `package.json` and `LICENSE*` file, and writes `public/licenses/THIRD-PARTY-NOTICES.md` with package name, version, licence and copyright/notice text. It is rerun whenever dependencies change (including Task 15's `@sentry/vue`). Direct dependencies/devDependencies in `package.json` still each need a hand-written CREDITS entry (build tools `buildOnly: true`).
- Tests call `validateCredits(CREDITS, { requireAttribution: true, fileExists: p => existsSync(join('public', p)) })` to check CC-BY attribution text and localPath existence relative to `public/`. CREDITS includes every **direct** `package.json` dependency/devDependency, original assets, callsigns/avatars, textures and self-hosted services. Tests also: (a) assert every package name in the production `npm ls --omit=dev --all --json` tree appears in `THIRD-PARTY-NOTICES.md`; (b) recursively enumerate **every file under `public/**` except `public/licenses/**`** and require a CREDITS entry with matching `localPath`; (c) assert `MIT.txt`, `Apache-2.0.txt`, `CC0-1.0.txt`, `CC-BY-4.0.txt` and `THIRD-PARTY-NOTICES.md` exist, are non-empty, and are linked from `/licences`.
- Renderer loads textures lazily in `GameRenderer.init()` via `TextureLoader` using `CITY_LEVEL.assets.textures`, reports progress and falls back to flat material colours if a texture fails without crashing.

- [ ] **Step 1: Write failing manifest/asset tests** asserting all CREDITS entries validate; every localPath exists; every `package.json` direct dependency/devDependency has a CREDITS entry; every production-tree package (from `npm ls --omit=dev --all --json`) appears in `THIRD-PARTY-NOTICES.md`; every file under `public/**` (except `public/licenses/**`) is listed as a localPath; all five `public/licenses/*` files exist and are non-empty; `three`/`nuxt`/`@vueuse/core`/`vitest` have entries; each texture file is > 1 KB and starts with expected WebP/JPEG magic bytes.
- [ ] **Step 2: Research/select three CC0 textures** (asphalt road, concrete/pavement, grey-blue facade/brick) from Poly Haven/ambientCG; download at no more than 1K source, resize/convert to 512 px WebP/JPEG, save source URLs and licence evidence in `research/licensing/texture-selection.md`; apply to city materials with `RepeatWrapping` and sensible repeat values. Do not use Pexels/Pixabay/Unsplash. Add full licence texts (`MIT.txt`, `Apache-2.0.txt`, `CC0-1.0.txt`, `CC-BY-4.0.txt`); run `npm run licences:notices` to generate `THIRD-PARTY-NOTICES.md`; copy the Apache-2.0/MIT texts from their canonical sources or installed packages.
- [ ] **Step 3: Implement** manifest entries, licence files, dependency/assets coverage tests, texture loading/fallback/progress, credits page updates (render links to local licence files). Ensure `/credits` and `/licences` still render grouped and attribution text displays.
- [ ] **Step 4: Verify** all unit/Nuxt tests pass and static build succeeds.
- [ ] **Step 5: Commit** `git add public app test research/licensing && git commit -m "feat: add CC0 city textures and complete licence ledger"`.

---

### Task 14: End-to-end verification, static build and manual QA

**Files:**
- Create: `test/e2e/routes.e2e.spec.ts`, `docs/qa/manual-checklist.md`
- Modify: `vitest.config.ts` (add `e2e` Node project, optional `playwright-core` only if a browser test is added), `package.json` scripts if needed

**Interfaces:**
- E2E project runs `test/e2e/**/*.spec.ts` in Node using `@nuxt/test-utils/e2e` `setup()` and `$fetch`. `/` HTML contains the Play link; `/how-to-play`, `/credits`, `/licences` return 200 with expected headings; `/play` returns the client-only shell with no server error. Browser-dependent WebGL/touch/performance checks stay manual (and optionally Playwright if `playwright-core` plus a browser is installed and recorded in CREDITS).
- `docs/qa/manual-checklist.md` lists: start → finish full run on desktop keyboard, gamepad, touch-emulated phone; verify the four-tank squad is visible (player + Alpha/Bravo/Charlie), ally chips show HP and "Respawning Ns" when a wingman is downed, wingmen lock/fire/dodge and count toward the quota, wingmen do not take pickups, friendly fire stays off, phase clear resets all four tanks; retry; pause/resume; tab hide auto-pause; corrupted localStorage recovery; no camera/photo permission prompts or text-name input; no console errors; **run the checks on both the WebGPU backend (where the browser supports it; confirm the logged backend) and forced WebGL 2 (`/play?renderer=webgl`)** with visual parity; 60 fps desktop target and ≥30 fps mid-range phone target on each available backend; `/credits` + `/licences` list every shipped library/asset; no reference images or `research/` files in `.output/public`; reduced-motion and low-quality toggles visibly work.

- [ ] **Step 1: Add E2E project and write failing route tests** (expected fail before e2e config added), implement config, run `npx vitest run --project e2e` until green.
- [ ] **Step 2: Run the complete verification suite:** `npm run test:unit`, `npm run test:nuxt`, `npx vitest run --project e2e`, `npx nuxt typecheck`, `npm run generate`.
- [ ] **Step 3: Validate the static artifact:** confirm `.output/public/index.html`, route HTML files, `/play` output, `licenses/`, `textures/`; grep/scan `.output/public` to confirm no `research` or reference images or forbidden names/logos (`Tank! Tank! Tank!`, `City Run`, `Tank Rodeo`) appear in shipped UI.
- [ ] **Step 4: Perform manual QA** on desktop landscape (Chrome/Safari/Firefox as available), gamepad, and at least one real phone in landscape (plus test holding it upright → auto-pause + rotate prompt → rotate back stays paused); record results and any tuning changes in `docs/qa/manual-checklist.md`. If frame rate is below target on Low, reduce particle/chunk caps or texture sizes and retest.
- [ ] **Step 5: Commit** `git add . && git commit -m "test: add e2e route checks and final verification"`.

---

### Task 15: Self-hosted analytics/error-reporting SDKs and privacy page

**Files:**
- Create: `app/utils/analytics.ts`, `app/utils/errorTracking.ts`, `app/plugins/errorTracking.client.ts`, `app/pages/privacy.vue`
- Modify: `package.json` (add `@sentry/vue@^11.29.0`), `nuxt.config.ts` (public runtime-config defaults: `umamiScriptUrl`, `umamiWebsiteId`, `umamiDomains`, `glitchtipDsn`, `appRelease`, `appEnvironment`, all default `''`; optional hidden Vite source maps when `NUXT_BUILD_SOURCEMAP === 'true'`), `app/app.vue` (Umami script via `useHead` only when URL+website ID are configured), `app/data/credits.ts`, `app/components/game/GameStage.client.vue`, `app/components/site/SiteFooter.vue`, `test/e2e/routes.e2e.spec.ts`
- Test: `test/unit/analytics.spec.ts`, `test/unit/errorTracking.spec.ts`, `test/nuxt/privacy.nuxt.spec.ts`; extend `test/nuxt/gameStage.nuxt.spec.ts`

**Interfaces:**
```ts
export type AnalyticsEventName = 'run_started' | 'phase_reached' | 'run_ended' | 'how_to_play_opened' | 'credits_viewed' | 'licences_viewed';
export type AnalyticsProps = { quality?: 'high' | 'low'; phaseId?: string; phaseIndex?: number; outcome?: 'win' | 'run-over' };
export type UmamiTracker = { track(event: string, data?: Record<string, unknown>): void };
export function createAnalytics(opts: { enabled: boolean; tracker?: UmamiTracker | null }): { track(event: AnalyticsEventName, props?: AnalyticsProps): void };
export function useAnalytics(): { track(event: AnalyticsEventName, props?: AnalyticsProps): void }; // reads runtime config + window.umami at call time
export function scrubSentryEvent<T extends Record<string, unknown>>(event: T): Record<string, unknown> | null;
export function initErrorTracking(app: App, opts: { dsn?: string; environment?: string; release?: string }): boolean;
export function reportError(error: unknown, context: { area: string }): string | null;
```
- **Analytics wrapper:** `createAnalytics` checks `enabled` and tracker presence, copies only allowed props for that event name, caps string lengths (≤64) and catches all tracker errors. We deliberately use Umami's official Nuxt `useHead` script snippet + this wrapper instead of the community `nuxt-umami` module (evaluated; one fewer dependency and exact allowlist control). `useAnalytics()` is a no-op unless both runtime-config values exist and `import.meta.dev` is false. Umami `identify`, error capture, replays and session data are never used; automatic SPA pageviews remain enabled via the script tag (`defer`, `data-website-id`, optional `data-domains` from `umamiDomains`). The tracker script URL/ID are public build-time config only.
- **Events wired in `GameStage`:** `run_started` on a new run/restart, `phase_reached` when a phase transitions into `playing` (`phaseId`, `phaseIndex`, `quality`), `run_ended` on result (`outcome`, `phaseId`, `quality`). Landing/How-to-Play link clicks may call `how_to_play_opened`; static routes get pageviews automatically. **Never** pass callsigns, avatars, scores, run IDs, localStorage or free text.
- **Error tracking:** `nuxt.config.ts` default DSN empty so dev/test make no calls. `initErrorTracking` no-ops without a DSN; otherwise calls `Sentry.init({ app, dsn, environment, release, sendDefaultPii: false, tracesSampleRate: 0, replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 0, maxBreadcrumbs: 0, beforeSend: event => scrubSentryEvent(event) })`. The client plugin calls it with runtime config. `scrubSentryEvent` keeps only `{ event_id, timestamp, platform, level, release, environment, exception, tags: { area } }` (area validated `^[a-z0-9-]{1,32}$`); strips `user`, `request`, `breadcrumbs`, `extra`, `contexts`, URLs/query and unknown tags/fields; returns `null` if no exception. `reportError(error, { area })` calls `Sentry.captureException(error, { tags: { area } })`, returns the event id or `null`, and swallows failures.
- **Loading errors:** in `GameStage.client.vue`, a `prepare()` rejection calls `reportError(error, { area: 'game-load' })`; the English error overlay shows "Could not load the game." plus `Reference: <eventId>` when an id was returned and a Retry button (existing behavior).
- **Privacy page:** `/privacy` (English) covers local-only profile/callsign/avatar/settings/scores, Umami aggregate cookieless analytics and allowlisted game events, GlitchTip technical error reports with profile data excluded, self-hosted infrastructure, no accounts/ads/session recording, and retention/contact wording without legal certification claims. Footer/landing link it. `test/nuxt/privacy.nuxt.spec.ts` checks route renders, key sections exist, footer link works; `test/e2e/routes.e2e.spec.ts` adds `/privacy`.
- **Credits:** add `@sentry/vue` 11.29.0 MIT entry; run `npm run licences:notices`; existing credits tests must pass.

- [ ] **Step 1: Install `@sentry/vue` and write failing analytics tests** with a fake tracker: disabled/no tracker no-ops; enabled forwards `run_started`; unknown/extra props (e.g. `alias`, `avatar`, `score`, `email`) are stripped; event name not in allowlist is ignored; tracker throwing never propagates; `useAnalytics` no-ops with empty runtime config.
- [ ] **Step 2: Write failing error-tracking tests** with `vi.mock('@sentry/vue')`: `initErrorTracking` no-ops without DSN; with DSN passes `sendDefaultPii:false`, zero tracing/replay and the scrubber; synthetic event with user/request/breadcrumbs/extra/query/alias returns only allowlisted fields and no PII strings; `reportError` returns mocked event id, uses sanitized area and returns null/safe when capture throws. Write failing privacy Nuxt test and extend `gameStage.nuxt.spec.ts` to assert error overlay shows `Reference: evt_123` when `reportError` returns that id and analytics events fire only on start/new phase/result.
- [ ] **Step 3: Implement** config defaults, analytics/error utilities, client plugin, Umami script injection in `app.vue`, GameStage wiring, privacy page, footer links, credits entry, and e2e route addition. Do not enable tracker script in test/dev; verify with runtime config defaults that no request to Umami/GlitchTip is made in tests.
- [ ] **Step 4: Verify** new unit/Nuxt tests, existing `gameStage`/credits tests, `npm run licences:notices`, `npx nuxt typecheck`, `npm run generate`, and `npx vitest run --project e2e` pass.
- [ ] **Step 5: Commit** `git add app test package.json package-lock.json public/licenses docs && git commit -m "feat: add self-hosted analytics/error hooks and privacy page"`.

---

### Task 16: Self-hosted k3s/Rancher deployment assets for web, Umami, GlitchTip and source maps

**Files:**
- Create: `.dockerignore`, `deploy/README.md`, `deploy/web/Dockerfile`, `deploy/web/Caddyfile`
- Create: `deploy/k8s/web/{deployment,service,kustomization}.yaml`
- Create: `deploy/k8s/postgres/{statefulset,service,init-configmap,backup-cronjob,secrets.example.yaml,kustomization}.yaml`
- Create: `deploy/k8s/umami/{deployment,service,kustomization}.yaml`, `deploy/k8s/glitchtip/{Chart.yaml,values.yaml,README.md}`, `deploy/k8s/overlays/template/{kustomization.yaml,patches.yaml}`
- Modify: `app/data/credits.ts` (service entries)
- Test: `test/unit/deployAssets.spec.ts`

**Interfaces / required deployment behaviour:**
- **Target platform (owner-supplied):** k3s managed with Rancher; workloads and databases live in one namespace (default `tank-game`, overlay-configurable); a Cloudflare Tunnel provides public hostnames and edge TLS (no cert-manager or per-service TLS certificates required); an in-cluster SMTP mailserver is available for GlitchTip email; PVCs use k3s default StorageClass `local-path` unless the overlay overrides it. Only ClusterIP Services are required; do **not** create public Ingress/LoadBalancer/TLS objects by default. Rancher can deploy via Import YAML/`kubectl -k` or Helm Apps; README documents both.
- **Cloudflare Tunnel routing (documented placeholders, owner attaches domains):**
  - `game.<domain>` → `http://web.<namespace>.svc.cluster.local:8080`
  - `analytics.<domain>` → `http://umami.<namespace>.svc.cluster.local:3000`
  - `errors.<domain>` → GlitchTip web Service URL from the installed chart (verify actual Service name/port, e.g. `http://glitchtip-web.<namespace>.svc.cluster.local:8000`)
  - These targets work when `cloudflared` runs inside the cluster. If the tunnel runs outside, route it to an internal Traefik ingress/reachable Service instead; README explains the two cases. TLS terminates at Cloudflare.
  - Cloudflare rules in README: bypass cache for HTML, `analytics.<domain>/api/*`, `errors.<domain>/*` (and any GlitchTip chunk-upload paths); cache hashed `_nuxt/*` and optionally `/script.js`. Protect admin dashboards with **Cloudflare Access**; allow unauthenticated bypass only for Umami `/script.js` + `/api/send` and GlitchTip's Sentry ingest endpoints (inspect the installed chart's routes; keep admin/API paths behind Access; use a service token for source-map uploads if needed). Do not expose databases.
- **Web image:** `deploy/web/Dockerfile` starts from a pinned `caddy:2.x-alpine` tag (record exact tag), copies prebuilt `.output/public` to `/srv` and the `Caddyfile`; runs as non-root UID/GID 10001 with emptyDir mounts for Caddy `/data` and `/config`; exposes port 8080. `Caddyfile`: listen `:8080`, root `/srv`, compression, static `file_server`, security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`), long cache for hashed `_nuxt` assets, short cache for HTML. No `.map` files may remain in `/srv`. Kustomize Deployment: 1–2 replicas, readiness/liveness HTTP `/` on 8080, `runAsNonRoot`, `allowPrivilegeEscalation:false`, `readOnlyRootFilesystem:true`, modest requests/limits, image from overlay (never `:latest` in committed manifests); ClusterIP Service port 8080.
- **Build & source-map pipeline (in `deploy/README.md`):** set public env vars (`NUXT_PUBLIC_UMAMI_SCRIPT_URL=https://analytics.<domain>`, `NUXT_PUBLIC_UMAMI_WEBSITE_ID`, optional `NUXT_PUBLIC_UMAMI_DOMAINS`, `NUXT_PUBLIC_GLITCHTIP_DSN`, `NUXT_PUBLIC_APP_RELEASE`, `NUXT_PUBLIC_APP_ENVIRONMENT=production`, `NUXT_BUILD_SOURCEMAP=true`), run `npm ci && npm run generate`; optionally upload source maps with `glitchtip-cli` / Sentry-compatible CLI using `SENTRY_URL=https://errors.<domain>` + secret auth token/org/project/release; delete `*.map` from `.output/public`; build/push the web image; update the image tag in the overlay. Source maps/tokens never enter the image, repo or public routes.
- **Shared PostgreSQL (`deploy/k8s/postgres/`):** one StatefulSet (pinned `postgres:17-alpine`, UTC timezone, PVC via `volumeClaimTemplates` with `storageClassName: local-path` override-able) + ClusterIP Service + `init-configmap.yaml` SQL that creates separate roles/databases `umami` and `glitchtip` from Secret-provided passwords (or uses envsubst/entrypoint init scripts; document chosen mechanism); `secrets.example.yaml` shows required Secret keys (`POSTGRES_PASSWORD`, `UMAMI_DATABASE_URL`, `UMAMI_APP_SECRET`, `GLITCHTIP_DATABASE_URL`, `GLITCHTIP_SECRET_KEY`, SMTP/from email) with placeholders only. An overlay can point both apps at an existing/external Postgres instead; README includes that option. Health probes and modest resources.
- **Backups:** because k3s `local-path` volumes are node-local, include `backup-cronjob.yaml` running `pg_dump` (custom-format) for both databases on a schedule to a separate backup PVC, with retention; README documents an optional off-cluster copy (R2/S3 or owner's backup tool) and a **tested restore procedure** in a scratch database/pod. Document Umami/GlitchTip data retention (GlitchTip 90 days configured; Umami until deleted).
- **Umami (`deploy/k8s/umami/`):** Deployment with pinned official PostgreSQL-compatible Umami image tag (verify exact image/tag, no `latest`), `DATABASE_URL` + `APP_SECRET` via `secretKeyRef`, port 3000, readiness probe `/api/heartbeat`, modest resources; ClusterIP Service; kustomization. No bundled Postgres. README covers first login (`admin`/`umami`, forced password change in v3.5+), creating the website/domain, copying the website ID, no registration in app code, and Access protection.
- **GlitchTip (`deploy/k8s/glitchtip/`):** wrapper Helm chart depending on the official GlitchTip chart repo `https://gitlab.com/api/v4/projects/16325141/packages/helm/stable` (pin chart version); `values.yaml` disables bundled Postgres and Valkey and points `DATABASE_URL` at the shared Postgres DB `glitchtip` via existing Secret; supports existing SMTP mailserver secret in the same namespace (e.g. `EMAIL_URL=smtp://user:pass@<mailserver-service>.<namespace>.svc.cluster.local:<port>`, `DEFAULT_FROM_EMAIL`, admin email); set `SECRET_KEY`, `GLITCHTIP_DOMAIN=https://errors.<domain>`, `ALLOWED_HOSTS=errors.<domain>,<glitchtip-service-name>,localhost`, `CSRF_TRUSTED_ORIGINS=https://errors.<domain>`, `GLITCHTIP_ENABLE_UPTIME=False`, `GLITCHTIP_ENABLE_LOGS=False`, `GLITCHTIP_ENABLE_MCP=False`, retention 90 days, `ENABLE_USER_REGISTRATION=False`, resources guided by ~512 MiB, ingress disabled (tunnel routes to Service), and a shared uploads PVC for source maps across web/worker. If chunked source-map uploads are enabled, set `GLITCHTIP_CHUNK_UPLOAD_USE_RELATIVE_URL=true` and verify web/worker share the volume. Exact chart value keys must be read from the pinned upstream chart and recorded in `values.yaml`/README; run `helm dependency build` + `helm template` when Helm is available.
- **Overlay & README (`deploy/k8s/overlays/template/`, `deploy/README.md`):** overlay sets namespace, image tags/registry, storageClassName (`local-path`), placeholder base domain and non-secret GlitchTip host env; no real hostnames, tokens or passwords committed. Runbook covers: known cluster facts (k3s, Rancher, Cloudflare Tunnel, same-namespace DBs, in-cluster mailserver); remaining placeholders (domain/hostnames, container registry + pull secret if private, SMTP service host/port/credentials/from address, admin email, backup target if off-cluster, Cloudflare Access policy preference, namespace name); Tunnel public-hostname table and cache/Access rules; secret creation or External Secrets/Sealed Secrets; apply order (namespace/secrets → Postgres + backup CronJob → Umami + create site/website ID → GlitchTip Helm + create project/DSN/token/first admin → configure Tunnel hostnames/Access → build app with public env, optional source-map upload, strip maps, build/push image, apply overlay → verify Umami realtime/event, GlitchTip test event + readable stack, game works with analytics/errors blocked). Live rollout is **not** performed here; it waits for the owner to fill placeholders and apply with Rancher/kubectl/Helm.
- **Credits:** add self-hosted `service` entries for Umami 3.x (MIT), GlitchTip 7.x (MIT), PostgreSQL 17 (PostgreSQL Licence), Caddy 2.x (Apache-2.0); add build/deploy-only `glitchtip-cli` (MIT, beta) library entry; `/licences` groups services separately; `@sentry/vue` already added in Task 15. Record versions actually pinned. Tests enforce these entries and no `:latest` image tags.

- [ ] **Step 1: Write failing `deployAssets.spec.ts`**: required files exist; Kustomize/Helm files contain no `image: …:latest` or `CHANGE_ME` outside `*.example.yaml`; `Caddyfile` listens on 8080; Dockerfile uses non-root; GlitchTip values contain registration-disabled/retention/Valkey-off/DATABASE_URL/ALLOWED_HOSTS/EMAIL_URL settings; shared Postgres init SQL creates `umami` and `glitchtip` databases; Tunnel routing table is in README; backup CronJob exists; CREDITS includes Umami/GlitchTip/PostgreSQL/Caddy/glitchtip-cli; README mentions hostnames, secrets, backups, source-map upload and apply order.
- [ ] **Step 2: Implement manifests/values/Dockerfile/Caddyfile/README** with placeholder domains and secret examples only; no Ingress/TLS objects unless the owner later asks for them. Run `kubectl kustomize deploy/k8s/overlays/template >/dev/null` and `helm dependency build deploy/k8s/glitchtip && helm template glitchtip deploy/k8s/glitchtip >/dev/null` if those CLIs are available (record skipped checks); validate rendered YAML contains no real secrets.
- [ ] **Step 3: Verify** unit/Nuxt/e2e suites, `npm run licences:notices`, `npm run generate`; if Docker is available, build `deploy/web/Dockerfile` from prebuilt `.output/public` and verify no `*.map` files in the image; confirm `/licences` shows service entries. Update `docs/qa/manual-checklist.md` with self-hosted verification steps (analytics realtime visit + one game event, test error reaches GlitchTip with readable stack trace, ad-blocked/telemetry endpoints down leaves gameplay unaffected, privacy page matches actual collection, backup restore drill).
- [ ] **Step 4: Commit** `git add deploy .dockerignore app/data/credits.ts public/licenses test docs research && git commit -m "feat: add self-hosted k3s deployment for site, analytics and GlitchTip"`.

---

## Execution Notes for Implementers

- Start each task from a clean test run; never commit with failing tests. When a task changes a shared type/function defined earlier, update all callers and earlier tests in the same task.
- Keep the simulation core free of browser/rendering/framework dependencies so it can run unchanged in Node (tests and a future server-authoritative room service): `types.ts`, `config.ts`, `rng.ts`, `levels/`, `modes/`, `state.ts`, `ai.ts`, `aiming.ts`, `scoring.ts`, `weapons.ts`, `systems/` and `storage/scoreBook.ts` must **not** import `three`, `three/webgpu`, Vue, Nuxt or any renderer/audio/engine module, and must not touch DOM globals, storage or network APIs. Only `engine.ts`, `input.ts`, `loop.ts` (RAF), `audio.ts`, `render/**`, pages/components and composables are browser/Vue-facing; `render/**` alone imports Three.js (`three/webgpu`). Add/extend the source-scan unit test (Task 6 `rng.spec.ts` or a dedicated `imports.spec.ts`) to assert these simulation files contain no `from 'three'`, `from 'three/webgpu'`, `from 'vue'`, `from 'nuxt` or `Math.random(` imports/calls. All simulation and `ai.ts` tests run in plain Node with no DOM/Three environment.
- Use configuration values from `DEFAULT_TUNING` / definitions. Tests may pass `tuning` overrides to `GameSim` or use `makeTestLevel` tiny fixtures; production values stay in the city definition/tuning.
- Prefer plain objects and typed arrays/loops in hot sim/render paths; pools for projectiles/FX/debris. Avoid per-frame allocations in renderer sync beyond small snapshots.
- Landscape-first framing, the 90/60/90 per-phase timers, the 100 HP/2s respawn/−5s rule, hull steering with camera follow, and the Umami + GlitchTip stack are user-confirmed (timers remain config values). Final review of the spec/plan, execution approach, and deployment placeholders are pending; if anything conflicts with locked decisions, stop and raise it rather than silently changing the design.

## Self-Review Notes

- **Spec coverage:** static shell and pages (1, 3, 12, 15); credits/licences manifest (3, 4, 13, 15, 16); profile/callsign/avatar picker (4, 12); local scores + `ScoreBoard` top-10 UI (5, 12); deterministic sim, seeded RNG and future seams (2, 6–9); auto-aim/weapons/pickups/swarm (7); **four-tank squad + AI wingmen (`WingmanController`, ally lifecycle, team rules, ally HUD, determinism) (7B)**; bosses/destruction/scoring (8); input/loop/facade (9); **procedural rendering/city/camera with WebGPU-first `WebGPURenderer` + automatic WebGL 2 fallback (10)**; FX/quality on both backends (11); playable stage/HUD (ally chips)/overlays/touch/audio (12); textures/licence files/QA incl. both backends (13, 14); self-hosted Umami/GlitchTip SDK hooks, privacy page and tests (15); Kubernetes web/Umami/GlitchTip manifests, build/source-map docs and verification (16); tests throughout Task 14 + Task 16.
- **Deliberately not covered in first plan:** PVP, online co-op/room codes/remote-human seats, Jev/ML-driven wingman personalities, extra levels, shared leaderboards, free-text names, camera/photo avatars, PWA/service worker, tank garages/upgrades. Only their seams are built (AI wingmen themselves ARE covered in Task 7B). Live cluster rollout and DNS/TLS/secrets provisioning wait for owner-supplied cluster details; Task 16 delivers the manifests and runbook.
- **Known tuning gaps:** exact boss attack geometry/damage numbers, texture choices and manual device performance thresholds are builder/playtest calls allowed by the spec; they must not alter the locked phase/counter/score values.
- **Independent review pass applied:** a reviewer on a different model flagged eight gaps; this revision adds the seeded `SeededRng` and determinism tests (Tasks 6–8), full discriminated-union profile/name/avatar seams that still accept only presets now (Task 4), objective/spawn/mode/level extension data shapes (Task 2), the `ScoreBoard` top-10 UI on landing/start/results (Tasks 5/12), spec-aligned boss scoring and accumulated-damage third building collapse (Task 8), dependency/public-asset coverage checks plus full licence texts (Task 13), and loading progress/error/retry (Tasks 9/10/12). A second pass added full level/phase/mode data seams (collision blockers, asset keys, intro/clear/fail/escalation effects, mode phase/match settings), full production-dependency notices + every-public-file coverage, and a shared `AvatarSelection` contract for `RunResult`/`ScoreBoard`/`AvatarView`. The user's later self-hosted analytics/error-logging request is covered by Tasks 15–16 and the privacy/observability sections of the spec. A later revision (2026-12-28) added the user-confirmed **four-tank MVP squad** (Task 7B, ally rules across Tasks 2/5/6/7/8/9/12), **WebGPU-first renderer with WebGL 2 fallback** (Tasks 9–12/14), and recorded **Jev/ML wingman personalities as future-only** (no MVP task). Landscape-first framing, per-phase timers/respawn (config values), hull steering with camera follow, and the Umami + GlitchTip + privacy-page stack are confirmed by the user. Remaining gate: user's review and final approval of the spec/plan, choice of execution approach, and remaining k3s/Cloudflare/mailserver placeholders before actual rollout (manifests can be built first).
