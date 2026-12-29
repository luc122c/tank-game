# Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve the branch review's IP/licensing, gameplay determinism, analytics privacy, boss design, and minor lifecycle/accessibility/security findings.

**Architecture:** Keep the existing Nuxt static site + plain-TypeScript deterministic simulation + Three.js renderer. Browser randomness enters only at the engine boundary (`Game`), as a 32-bit seed passed into `GameSim`; simulation code stays browser/Three.js/Vue-free. Licensing files/tests stay source-of-truth in `app/data/credits.ts`, `public/licenses/` and root licence documents. Minor fixes stay local to their owning modules, with one independently tested commit per task.

**Tech Stack:** Nuxt 4.7, Vue 3, TypeScript 6, Three.js `three/webgpu`, Vitest + `@nuxt/test-utils`, Wrangler static assets, browser Web Crypto (`crypto.getRandomValues`) and Gamepad API.

**Spec:** `docs/superpowers/specs/2026-12-28-browser-tank-game-design.md`, `research/refinements/decisions.md`, and the branch review findings recorded in this plan.

## Global Constraints

- Code is MIT; original models/textures/audio/UI/writing are CC BY 4.0; third-party assets are CC0, CC BY 4.0 or CC BY 3.0 only with provenance recorded in `app/data/credits.ts` and licence texts in `public/licenses/`.
- No copied reference-game assets, names, characters, UI, audio, art or code; `research/` reference media remains untracked and must never be shipped.
- Simulation core (`app/game/state.ts`, `config.ts`, `rng.ts`, `levels/`, `modes/`, `ai.ts`, `aiming.ts`, `scoring.ts`, `weapons.ts`, `systems/`, `storage/`) must not import Vue/Three.js/Nuxt/DOM/storage/network; browser crypto use lives only in `app/game/engine.ts`.
- Tests must be deterministic: inject `seedSource` in engine tests; never rely on real `crypto` output or wall-clock time in assertions.
- Static site is generated with `npm run generate` and deployed via Cloudflare Workers Static Assets; `wrangler.jsonc` owns the Worker config and `tank.nelson.zone` custom-domain route.
- Every task ends with its own commit. Run the task's focused tests plus `npx nuxt typecheck`; final verification runs `npm test`, `npx nuxt typecheck`, `npm run generate`, `npx wrangler deploy --dry-run`.
- Update `research/refinements/decisions.md` and `docs/known-issues.md` whenever a task changes a prior decision/status.

## Review Focus

- Browser without `crypto.getRandomValues` or with injected seed source: a run still starts with a valid uint32 seed and no test flakiness.
- Configured production Umami URL is malformed or empty: no analytics script/request is emitted and `/privacy` remains accurate; no silent switch to `cloud.umami.is`.
- A player restarts after a win/loss or unmounts `/play` during loading: no stale FX/camera state, no leaked `Game`/renderer, and a new run gets a new seed.
- Low-quality mobile run: simulation uses `activeCap.low` (14), not the high cap (20), and a later restart uses a changed quality setting.
- A CC BY asset entry and shipped public asset: every CC BY attribution names its actual creator(s), root licence documents are present, and generated third-party notices include real licence text rather than package.json stubs for shipped code.
- Boss silhouette: final boss must read as an original open-frame/gantry machine, not a building/tower with facade/windows/roof.

---

### Task 1: Per-run crypto seed and quality into `GameSim`

**Files:**
- Modify: `app/game/types.ts` (`SimSnapshot` adds `seed: number`, `quality: QualityLevel`)
- Modify: `app/game/state.ts` (store `seed`, expose both in `getSnapshot()`)
- Modify: `app/game/engine.ts` (`GameOptions.seedSource?`, exported `randomSimSeed()`, pass `seed` + `quality` in `makeSim()`)
- Test: `test/unit/engine.spec.ts`

**Interfaces:**
- `export function randomSimSeed(): number` — returns `Uint32Array(1)[0]! >>> 0` from `globalThis.crypto.getRandomValues`; fallback `((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0)` only when Web Crypto is unavailable.
- `GameOptions.seedSource?: () => number` — optional injection hook; default is `randomSimSeed`.
- `makeSim()` calls `(this.options.seedSource ?? randomSimSeed)()` on every construction/restart and passes `{ seed, quality: this.quality }` to `GameSim`.
- `GameSim` stores `private readonly seed: number`, constructs `SeededRng(seed)`, and returns `seed` + `quality` in every snapshot.

- [ ] **Step 1: Write failing tests in `test/unit/engine.spec.ts`**

Extend `makeGame` options with `quality?: QualityLevel` and `seedSource?: () => number`. Add tests:

```ts
it('uses a fresh injected seed per run and passes configured quality into the sim', async () => {
  const seeds = [0x12345678, 0x87654321]
  let next = 0
  const { game, raf, renderer } = makeGame({
    quality: 'low',
    seedSource: () => seeds[next++]!,
  })
  await game.prepare()
  game.start()
  raf.frame(20)
  expect(renderer.snapshots.at(-1)).toMatchObject({ seed: seeds[0], quality: 'low' })
  game.setQuality('high')
  game.restart()
  raf.frame(20)
  expect(renderer.snapshots.at(-1)).toMatchObject({ seed: seeds[1], quality: 'high' })
  game.destroy()
})

it('randomSimSeed uses crypto.getRandomValues and falls back to a uint32', () => {
  vi.stubGlobal('crypto', { getRandomValues: (values: Uint32Array) => { values[0] = 0xdeadbeef; return values } })
  expect(randomSimSeed()).toBe(0xdeadbeef)
  vi.stubGlobal('crypto', undefined)
  const fallback = randomSimSeed()
  expect(Number.isInteger(fallback)).toBe(true)
  expect(fallback).toBeGreaterThanOrEqual(0)
  expect(fallback).toBeLessThanOrEqual(0xffffffff)
  vi.unstubAllGlobals()
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --project unit test/unit/engine.spec.ts`
Expected: FAIL because `SimSnapshot.seed/quality` and `GameOptions.seedSource` do not exist.

- [ ] **Step 3: Implement seed/quality plumbing**

Apply the signatures above in `engine.ts`, `state.ts`, and `types.ts`. Import `randomSimSeed` in the test from `~/game/engine` and `vi` from `vitest`.

- [ ] **Step 4: Run focused tests and typecheck**

Run: `npx vitest run --project unit test/unit/engine.spec.ts && npx nuxt typecheck`
Expected: PASS, typecheck exit 0.

- [ ] **Step 5: Commit**

```bash
git add app/game/engine.ts app/game/state.ts app/game/types.ts test/unit/engine.spec.ts
git commit -m "fix: seed each run from browser crypto and pass quality"
```

---

### Task 2: Invalid Umami URL disables analytics instead of falling back to cloud

**Files:**
- Create: `app/utils/umamiScriptUrl.ts`
- Modify: `nuxt.config.ts` (remove `UMAMI_CLOUD_SCRIPT_URL` fallback; use helper; preserve warning)
- Modify: `app/pages/privacy.vue` (state invalid configured URL disables analytics)
- Modify: `README.md` (invalid URL warning/disabled wording), `research/refinements/decisions.md` (update decision 31 + change history)
- Test: `test/unit/umamiScriptUrl.spec.ts`

**Interfaces:**
- `export function resolveUmamiScriptUrl(raw: string | undefined): { url: string; warning: string | null }`.
  - `undefined` / whitespace/empty => `{ url: '', warning: null }`.
  - `new URL(trimmed)` with protocol `http:` or `https:` => `{ url: trimmed, warning: null }`.
  - Anything else => `{ url: '', warning: 'NUXT_PUBLIC_UMAMI_SCRIPT_URL is not a valid http(s) URL; analytics and error reporting are disabled.' }`.
- `nuxt.config.ts` calls helper with `process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL`, logs `warning` when present, writes `process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL = resolved.url` (empty disables script injection in `app/app.vue`/`analytics.ts`). Keep `optionalUrl` runtime schema; remove cloud fallback constant.

- [ ] **Step 1: Write failing test `test/unit/umamiScriptUrl.spec.ts`**

```ts
it('accepts http(s) URLs, treats empty as disabled, and disables malformed values', () => {
  expect(resolveUmamiScriptUrl('https://pip.nelson.zone/pip.js')).toEqual({
    url: 'https://pip.nelson.zone/pip.js', warning: null,
  })
  expect(resolveUmamiScriptUrl('')).toEqual({ url: '', warning: null })
  expect(resolveUmamiScriptUrl(undefined)).toEqual({ url: '', warning: null })
  for (const raw of ['not a url', 'javascript:alert(1)', 'ftp://example.com/script.js']) {
    const result = resolveUmamiScriptUrl(raw)
    expect(result.url).toBe('')
    expect(result.warning).toContain('disabled')
    expect(result.warning).not.toContain('cloud.umami.is')
  }
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --project unit test/unit/umamiScriptUrl.spec.ts`
Expected: FAIL because module does not exist.

- [ ] **Step 3: Implement helper and wire config/privacy/docs**

Create helper with `URL` + protocol check. Update `nuxt.config.ts`. Change privacy wording to say analytics/error reporting run only when both a valid Umami URL and website ID are configured; invalid values disable them. Update README's invalid-URL note and decision log history.

- [ ] **Step 4: Run focused tests/typecheck**

Run: `npx vitest run --project unit test/unit/umamiScriptUrl.spec.ts test/unit/analytics.spec.ts && npx nuxt typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/utils/umamiScriptUrl.ts nuxt.config.ts app/pages/privacy.vue README.md research/refinements/decisions.md test/unit/umamiScriptUrl.spec.ts
git commit -m "fix: disable analytics for invalid Umami script URLs"
```

---

### Task 3: Redesign final boss away from a building-shaped robot

**Files:**
- Modify: `app/game/render/models.ts` (replace `buildTowerWalker` with original open-frame `buildGantryWalker`; no `cityFacade`, window bands, roof slab or facade torso)
- Modify: `app/game/render/renderer.ts`, `app/game/render/showcase.ts` (import/use new builder)
- Modify: `app/data/modelGuide.ts` (`boss` entry name/description), `app/pages/how-to-play.vue` (phase 3 copy)
- Test: `test/unit/render/models.spec.ts`, `test/unit/modelGuide.spec.ts`

**Interfaces:**
- `export function buildGantryWalker(materials: GameMaterials = createMaterials()): Group` — keep `group.name = 'boss'`, `userData = { role: 'enemy', kind: 'boss' }`, preserve `leg-upper-left/right`, `leg-lower-left/right`, `eye`, `beacon-left/right` object names needed by renderer motion.
- New silhouette: four articulated legs + foot pads; central dark armored generator/reactor core with exposed purple orb; open cross-braced steel truss ribs (enemyDark + enemyRed accents) instead of solid facade body; sensor head with eye; side wrecking-ball arm; beacons. No `cityFacade`/`buildingFacade`, no `window-band-*`, no `roof-slab`/`tower-crown`/`tower-body`.

- [ ] **Step 1: Write failing tests**

In `test/unit/render/models.spec.ts` update import to `buildGantryWalker`, use it for `boss`, add:

```ts
it('builds the final boss as an open-frame gantry, not a facade building', () => {
  const boss = buildGantryWalker()
  const forbiddenNames = ['tower-body', 'tower-crown', 'roof-slab', 'window-band-0']
  boss.traverse((child) => {
    const mesh = child as Mesh
    if (!mesh.isMesh) return
    expect(forbiddenNames).not.toContain(mesh.name)
    expect((mesh.material as { name?: string }).name).not.toBe('city-facade')
  })
  expect(boss.getObjectByName('leg-upper-left')).toBeTruthy()
  expect(boss.getObjectByName('eye')).toBeTruthy()
})
```

In `test/unit/modelGuide.spec.ts` assert:
```ts
const boss = getModelGuideEntry('boss')!
expect(boss.name).toMatch(/gantry/i)
expect(boss.description.toLowerCase()).not.toMatch(/building|tower/)
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run --project unit test/unit/render/models.spec.ts test/unit/modelGuide.spec.ts`
Expected: FAIL on missing builder/old copy.

- [ ] **Step 3: Implement new model and copy**

Replace the old tower model in `models.ts`, update imports in `renderer.ts`/`showcase.ts`, update model guide and `/how-to-play` phase 3 wording to "gantry walker". Keep triangle count within existing `>300 && <=9000`, shadow flags/cast shadows and finite bounds.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run --project unit test/unit/render/models.spec.ts test/unit/modelGuide.spec.ts && npx nuxt typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/game/render/models.ts app/game/render/renderer.ts app/game/render/showcase.ts app/data/modelGuide.ts app/pages/how-to-play.vue test/unit/render/models.spec.ts test/unit/modelGuide.spec.ts
git commit -m "fix: redesign final boss as an original gantry walker"
```

---

### Task 4: Complete copyright attribution, root licences and notices

**Files:**
- Modify: `app/data/credits.ts` (specific Game Icons authors + attribution; add Umami `service-umami` entry)
- Create: `LICENSE` (MIT, `Copyright (c) 2026 tank-game contributors`), `ASSET-LICENSES.md` (short note: code MIT; original assets CC BY 4.0; third-party assets per `CREDITS`/`public/licenses/`; research reference material excluded from git/shipping)
- Modify: `README.md` (link root licence/asset note)
- Modify: `research/licensing/icon-selection.md` (authors per icon, remove `/licences` references, include icon source links)
- Modify: `research/licensing/framework-licences.md` (remove stale GlitchTip/Sentry/PostgreSQL/Caddy rows; keep current Umami/Cloudflare/current dependencies)
- Modify: `scripts/generate-third-party-notices.mjs` (match `LICENCE`, `LICENSE-MIT`, `LICENSE-APACHE`, `license-mit`, `license-cc0`, `COPYING*`, `UNLICENSE`; combine all matched notice files; keep fallback only when no file exists), regenerate `public/licenses/THIRD-PARTY-NOTICES.md`
- Modify tests: `test/unit/creditsAssets.spec.ts`, `test/unit/cloudflareConfig.spec.ts`, `test/nuxt/creditsPages.nuxt.spec.ts`

**Exact Game Icons attribution:**
- creator: `Lorc, Delapouite, Carl Olsen, sbed`
- attributionText: `Preset avatar icons adapted from Game Icons by Lorc (power-lightning, cog), Delapouite (round-star, robot-antennas, upgrade), Carl Olsen (flame) and sbed (shield, wrench) — https://game-icons.net/ — licensed under CC BY 3.0.`
- `icon-selection.md` adds an Author column mapping: bolt/gear→Lorc; star/antenna/chevron→Delapouite; flame→Carl Olsen; shield/wrench→sbed, with per-icon source URLs (`https://game-icons.net/1x1/<author>/<name>.html`).
- Umami credit: id `service-umami`, category `service`, title `Umami (self-hosted analytics)`, creator `Umami Software`, sourceUrl `https://umami.is/`, licence `MIT`, licenceUrl MIT URL, usedIn `['site']`.

- [ ] **Step 1: Write/update failing tests**

Update `creditsAssets.spec.ts`:
```ts
const iconCredit = CREDITS.find((entry) => entry.id === 'game-icons')
expect(iconCredit?.creator).toBe('Lorc, Delapouite, Carl Olsen, sbed')
for (const author of ['Lorc', 'Delapouite', 'Carl Olsen', 'sbed']) {
  expect(iconCredit?.attributionText).toContain(author)
}
expect(existsSync(join(root, 'LICENSE'))).toBe(true)
expect(readFileSync(join(root, 'LICENSE'), 'utf8')).toMatch(/MIT License/)
expect(existsSync(join(root, 'ASSET-LICENSES.md'))).toBe(true)
const notices = readFileSync(join(publicDir, 'licenses', 'THIRD-PARTY-NOTICES.md'), 'utf8')
const noticeSection = (name: string) => notices
  .split(/\n## /)
  .find((block) => block.startsWith(`${name}@`)) ?? ''
expect(notices).toMatch(/Permission is hereby granted, free of charge/i)
expect(noticeSection('emoji-regex')).not.toContain('License declared in package.json')
expect(noticeSection('ignore')).not.toContain('License declared in package.json')
expect(noticeSection('type-fest')).toMatch(/CC0|MIT/)
```
Update `cloudflareConfig.spec.ts`: services include `service-cloudflare-workers` and `service-umami`; update `creditsPages.nuxt.spec.ts` to expect `Umami` text and not include Umami in removed list.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run --project unit test/unit/creditsAssets.spec.ts test/unit/cloudflareConfig.spec.ts && npx vitest run --project nuxt test/nuxt/creditsPages.nuxt.spec.ts`
Expected: FAIL on old attribution/credits/missing root files.

- [ ] **Step 3: Implement credits/docs/notices changes**

Apply exact attribution and Umami entry; add root documents; update icon/framework docs; update notices regex/read-all logic; run `npm run licences:notices` and inspect remaining fallback headings (only truly file-less packages should remain).

- [ ] **Step 4: Run tests and regenerate check**

Run: `npm run licences:notices && npx vitest run --project unit test/unit/creditsAssets.spec.ts test/unit/cloudflareConfig.spec.ts && npx vitest run --project nuxt test/nuxt/creditsPages.nuxt.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add LICENSE ASSET-LICENSES.md README.md app/data/credits.ts research/licensing scripts/generate-third-party-notices.mjs public/licenses/THIRD-PARTY-NOTICES.md test/unit/creditsAssets.spec.ts test/unit/cloudflareConfig.spec.ts test/nuxt/creditsPages.nuxt.spec.ts
git commit -m "docs: complete icon attribution, licences and notices"
```

---

### Task 5: Fix minor simulation + analytics gaps (perch spreading, duplicate intro, credits_viewed)

**Files:**
- Modify: `app/game/systems/swarm.ts` (deterministic radial jitter for perch spawn points clamped inside arena)
- Modify: `app/game/state.ts` (mark `introAnnounced = true` after pushing intro in `completePhase`)
- Modify: `app/pages/credits.vue` (call `analytics.track('credits_viewed')` once on mount)
- Test: `test/unit/sim/swarm.spec.ts`, `test/unit/sim/lifecycle.spec.ts`, `test/nuxt/creditsAnalytics.nuxt.spec.ts` (or creditsPages test with mocked analytics)

**Interfaces:**
- `perchSpawnPosition(rng, arena)` keeps the four base points and adds `rng.nextFloat()` angle/radius jitter up to 1.5 units with `clamp` to `[-halfW + 1, halfW - 1] / [-halfD + 1, halfD - 1]`; deterministic for a seed.
- After `this.enterPhaseIntro(); this.introAnnounced = true; events.push(this.phaseIntroEvent())` in `completePhase`, the next `step()` during the new intro emits no second `phase-intro`.
- In `credits.vue` use `onMounted(() => analytics.track('credits_viewed'))` (no server call); update mock test to assert one `credits_viewed` call.

- [ ] **Step 1: Write failing tests**

In `swarm.spec.ts` extend the quota spawn test with a fixed seed fixture that spawns multiple perches and assert not all perched positions equal (with 2 perches, positions differ; jitter values within arena). In `lifecycle.spec.ts` after `forceClear()` returns `phase-cleared, phase-intro`, step once more during intro and assert no additional `phase-intro` event in returned events. Add Nuxt test mocking `useAnalytics` and asserting `track('credits_viewed')` called once on mounted Credits page.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run --project unit test/unit/sim/swarm.spec.ts test/unit/sim/lifecycle.spec.ts && npx vitest run --project nuxt test/nuxt/creditsAnalytics.nuxt.spec.ts`
Expected: FAIL on duplicate intro/jitter/credits event.

- [ ] **Step 3: Implement fixes**

Update `swarm.ts` jitter, `state.ts` intro flag, `credits.vue` analytics call. Keep credits page client mount safe.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run --project unit test/unit/sim/swarm.spec.ts test/unit/sim/lifecycle.spec.ts && npx vitest run --project nuxt test/nuxt/creditsAnalytics.nuxt.spec.ts && npx nuxt typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/game/systems/swarm.ts app/game/state.ts app/pages/credits.vue test/unit/sim/swarm.spec.ts test/unit/sim/lifecycle.spec.ts test/nuxt/creditsAnalytics.nuxt.spec.ts
git commit -m "fix: spread perch spawns, single intro event and credits analytics"
```

---

### Task 6: Reset renderer effects/camera on restart and guard async loading unmount

**Files:**
- Modify: `app/game/render/fx.ts` (`reset()` clears active pool items, hides meshes, resets shake/random state without disposing pools)
- Modify: `app/game/render/renderer.ts` (`reset()` calls `fx.reset()`, clears `latestSnapshot`, sets `cameraReady = false`)
- Modify: `app/components/game/GameStage.client.vue` (check `destroyed` after dynamic-import awaits; guard `prepareGame` against null game/destroyed; destroy partial game)
- Test: `test/unit/render/fxPool.spec.ts`, `test/nuxt/gameStage.nuxt.spec.ts`

**Interfaces:**
- `FxSystem.reset(): void` — iterate all pools, release active items, hide every mesh, set `shakeAmplitude=0`, `shakeClock=0`, `randomState=0x9e3779b9`.
- `GameRenderer.reset()` — `collapsedBuildings.clear(); city?.reset(); fx?.reset(); latestSnapshot=null; cameraReady=false`.
- `GameStage.createGame()` after `await Promise.all(...)`: `if (destroyed) return`; construct local `nextGame`, assign `game = nextGame`; `prepareGame` checks `if (destroyed || !game) { game?.destroy(); game = null; return }` after each await and in catch.

- [ ] **Step 1: Write failing tests**

In `fxPool.spec.ts` spawn explosion/debris, call `fx.reset()`, expect `activeParticleCount === 0`, `currentShakeAmplitude === 0`, all visible `fx-*` decal/debris meshes hidden, and pool still usable for a subsequent `handleEvents` call. In `gameStage.nuxt.spec.ts`, add a `holdImport` deferred gate in the existing `mocks`/`vi.mock('~/game/engine', async () => { await mocks.importGate; return { Game: mocks.FakeGame } })` setup; mount, unmount before releasing the import, then release and settle; expect `mocks.instances` to remain empty and no error overlay. Also add a hold-`prepare` case asserting unmount destroys the constructed game once.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run --project unit test/unit/render/fxPool.spec.ts && npx vitest run --project nuxt test/nuxt/gameStage.nuxt.spec.ts`
Expected: FAIL because `reset`/unmount guard missing.

- [ ] **Step 3: Implement reset/guard logic**

Implement `FxSystem.reset`, renderer reset additions, and async destroyed guards in `GameStage.client.vue`. Ensure `onBeforeUnmount` still destroys an existing game and clears `wrapper` only after cleanup.

- [ ] **Step 4: Run focused tests and typecheck**

Run: `npx vitest run --project unit test/unit/render/fxPool.spec.ts && npx vitest run --project nuxt test/nuxt/gameStage.nuxt.spec.ts && npx nuxt typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/game/render/fx.ts app/game/render/renderer.ts app/components/game/GameStage.client.vue test/unit/render/fxPool.spec.ts test/nuxt/gameStage.nuxt.spec.ts
git commit -m "fix: reset effects/camera on restart and guard loading unmount"
```

---

### Task 7: Pause-menu resume for keyboard and gamepad

**Files:**
- Modify: `app/game/input.ts` (`attachResume(onResume)`, `detachResume()`, `pollPausedResume()`)
- Modify: `app/game/engine.ts` (`pause()` attaches resume listener, `resume()`/`restart()`/`destroy()` detaches; `handleRender()` polls paused gamepad Start)
- Test: `test/unit/input.spec.ts`, `test/unit/engine.spec.ts`

**Interfaces:**
- `InputManager.attachResume(onResume: () => void): void`: while detached/paused, listens for Escape/P keydown (ignore repeat, `preventDefault()`) and calls `onResume()`.
- `InputManager.detachResume(): void`: removes resume key listener and clears callback.
- `InputManager.pollPausedResume(): boolean`: reads active gamepad Start edge (`button 9` rising edge) without processing gameplay sticks/fire; returns true once on rising edge and clears `pauseQueued` so resuming does not immediately re-pause; resets edge state on disconnect.
- `GameOptions.gamepadProvider?: () => (Gamepad | null)[]` forwarded to `InputManager` for test injection.
- `Game.pause()` calls `input.detach()` then `input.attachResume(() => { if (this.paused && this.running) this.resume() })`; `resume()/restart()/destroy()` call `detachResume()`. `Game.handleRender(alpha)` when paused checks `if (this.input.pollPausedResume()) this.resume()`; paused render still runs via `GameLoop` paused branch.

- [ ] **Step 1: Write failing tests**

In `input.spec.ts`: attach manager, `attachResume(cb)`, dispatch Escape/P -> cb called and keydown `preventDefault` called; repeat ignored; gamepad with button 9 pressed -> `pollPausedResume()` true then false on next poll; release/press again true. In `engine.spec.ts`: pause game, dispatch Escape keydown on target -> onPause false callback/resumed; also pause and press gamepad Start between render frames -> resumed (inject a gamepad provider into `Game` if needed via optional input factory or test InputManager method + engine integration with `makeGame` gamepad provider option).

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run --project unit test/unit/input.spec.ts test/unit/engine.spec.ts`
Expected: FAIL because resume methods missing.

- [ ] **Step 3: Implement resume input path**

Add methods to `InputManager`, wire `Game` pause/resume/destroy/render, and ensure paused gameplay keys remain unprevented except the pause resume keys.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run --project unit test/unit/input.spec.ts test/unit/engine.spec.ts && npx nuxt typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/game/input.ts app/game/engine.ts test/unit/input.spec.ts test/unit/engine.spec.ts
git commit -m "fix: allow keyboard and gamepad resume from pause"
```

---

### Task 8: Respect OS reduced-motion setting by default

**Files:**
- Modify: `app/utils/settings.ts` (export `systemPrefersReducedMotion()`)
- Modify: `app/composables/useSettings.ts` (initial stored default uses system preference when no stored settings exist)
- Test: `test/unit/settings.spec.ts` (new helper tests)

**Interfaces:**
- `export function systemPrefersReducedMotion(): boolean` — returns true only when `typeof window !== 'undefined'`, `typeof window.matchMedia === 'function'`, and `window.matchMedia('(prefers-reduced-motion: reduce)').matches`.
- `export function initialSettings(): GameSettings` — clones `DEFAULT_SETTINGS` and sets `reducedMotion = systemPrefersReducedMotion()` when no saved settings exist.
- `useSettings` default factory uses `initialSettings()`; persisted user settings always win.

- [ ] **Step 1: Write failing tests**

In `settings.spec.ts` add:
```ts
it('follows the system reduced-motion preference for the initial default', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
  expect(systemPrefersReducedMotion()).toBe(true)
  expect(initialSettings().reducedMotion).toBe(true)
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  expect(systemPrefersReducedMotion()).toBe(false)
  expect(initialSettings().reducedMotion).toBe(false)
  vi.unstubAllGlobals()
})
```
Add a Nuxt composable test `test/nuxt/useSettings.nuxt.spec.ts`: clear localStorage, stub `window.matchMedia` for reduced motion true, call `useSettings()`, assert `settings.value.reducedMotion` is true; then write stored settings `{ ...DEFAULT_SETTINGS, reducedMotion: false }` and assert a fresh composable read keeps false.

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run --project unit test/unit/settings.spec.ts`
Expected: FAIL because helper missing.

- [ ] **Step 3: Implement helper/default factory**

Add helper and use in `useSettings` default factory only; preserve `normalizeSettings` behavior and existing `DEFAULT_SETTINGS` exports.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run --project unit test/unit/settings.spec.ts && npx nuxt typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/utils/settings.ts app/composables/useSettings.ts test/unit/settings.spec.ts
git commit -m "fix: respect system reduced-motion preference by default"
```

---

### Task 9: Add CSP and HSTS headers

**Files:**
- Modify: `public/_headers`
- Test: `test/unit/cloudflareConfig.spec.ts`

**Headers to add under `/*`:**
```text
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cloud.umami.is https://pip.nelson.zone; connect-src 'self' https://cloud.umami.is https://pip.nelson.zone; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

- [ ] **Step 1: Write failing assertions**

In `cloudflareConfig.spec.ts` extend `_headers` test:
```ts
expect(headers).toContain('Strict-Transport-Security: max-age=31536000; includeSubDomains')
expect(headers).toContain("Content-Security-Policy: default-src 'self'")
expect(headers).toContain("frame-ancestors 'none'")
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run --project unit test/unit/cloudflareConfig.spec.ts`
Expected: FAIL because headers absent.

- [ ] **Step 3: Add headers and document Umami-host note**

Add headers to `public/_headers`; update README/decisions note that custom Umami host must be reflected in CSP if changed. Keep security headers cache rules intact.

- [ ] **Step 4: Run focused test and generate/dry-run**

Run: `npx vitest run --project unit test/unit/cloudflareConfig.spec.ts && npm run generate && npx wrangler deploy --dry-run`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/_headers test/unit/cloudflareConfig.spec.ts README.md research/refinements/decisions.md
git commit -m "chore: add CSP and HSTS headers"
```

---

### Task 10: Ledger, decision log, bundle baseline and full verification

**Files:**
- Modify: `docs/known-issues.md` (record review follow-ups resolved; keep KI-007/KI-010/KI-011 backlog)
- Modify: `research/refinements/decisions.md` (change-history summary for review fixes)
- Modify: `test/e2e/bundleSize.e2e.spec.ts` only if bundle-size test reports intentional change after boss/UI updates
- Verify all tests/build/deploy dry-run

- [ ] **Step 1: Update docs**

Add review-fix entries to `docs/known-issues.md` with statuses Fixed for icon attribution, root licences, notices, boss redesign, seed/quality, Umami invalid URL, perch/intro/credits analytics, FX/restart reset, pause resume, reduced motion, CSP/HSTS. Add a short change-history entry to decisions log. Record any remaining minor fallback notices as backlog if not fixed.

- [ ] **Step 2: Run bundle-size test and update baseline intentionally if needed**

Run: `npm run test:bundle`
Expected: PASS; if it fails only on expected byte deltas from new code/model, update `baseline` numbers in `test/e2e/bundleSize.e2e.spec.ts` to the reported values and rerun until PASS. Commit that update separately (`test: refresh bundle-size baseline`).

- [ ] **Step 3: Run complete verification**

Run:
```bash
npm test
npx nuxt typecheck
npm run generate
npx wrangler deploy --dry-run
```
Expected: all tests pass (unit + nuxt + e2e), typecheck 0, generate succeeds, Wrangler dry-run validates `.output/public` and `tank.nelson.zone` route.

- [ ] **Step 4: Commit docs/verification updates**

```bash
git add docs/known-issues.md research/refinements/decisions.md test/e2e/bundleSize.e2e.spec.ts
git commit -m "docs: record review fixes and refresh verification"
```

---

## Execution Notes

- Seed choice: use Web Crypto `crypto.getRandomValues(new Uint32Array(1))[0]! >>> 0` in the browser engine boundary. Do not use `Math.random` unless Web Crypto is unavailable; keep `GameOptions.seedSource` for deterministic unit tests and future replay.
- Keep each task's commit focused; do not batch unrelated fixes.
- After Task 3 and Task 4, dispatch a fresh reviewer for IP/licensing sign-off before final merge.
- If the owner prefers accepting the old boss trade-dress risk instead of redesigning, stop at Task 3's decision point and record that accepted risk in `research/refinements/decisions.md`; otherwise proceed with the gantry redesign.
