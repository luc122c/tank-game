# Testing and local score storage plan

Researched 2026-12-28. No code written yet.

## Testing stack

User direction: **Vitest** + **Nuxt Test Utils**.

| Package | Version checked | Licence | Use |
|---------|-----------------|---------|-----|
| `vitest` | 5.1.2 | MIT | Test runner and assertions |
| `@nuxt/test-utils` | 4.5.0 | MIT | Nuxt environment helpers, `mountSuspended`, `mockNuxtImport`, e2e setup |
| `@vue/test-utils` | 2.6.0 | MIT | Wrapper around component mounting (used under `mountSuspended`) |
| `happy-dom` | 21.0.4 | MIT | Default DOM for the Nuxt test environment |
| `playwright-core` or `@playwright/test` | 1.66.1 | Apache-2.0 | Optional: real-browser e2e tests; add only when needed |

Nuxt's official testing guide recommends `@nuxt/test-utils` with Vitest and separate test projects (source: https://nuxt.com/docs/4.x/getting-started/testing).

### Proposed test projects

```text
test/
  unit/    # plain Node environment: game rules, storage, scoring, phase transitions
  nuxt/    # Nuxt environment: components, pages, composables, manifest rendering
  e2e/     # optional Node environment: built app smoke tests in a real browser
```

- `test/unit/*.spec.ts` — pure TypeScript tests with no Nuxt runtime. Fast and deterministic.
- `test/nuxt/*.spec.ts` — uses `defineVitestProject` from `@nuxt/test-utils/config`, `environment: 'nuxt'`, `domEnvironment: 'happy-dom'`; helpers from `@nuxt/test-utils/runtime`.
- `test/e2e/*.spec.ts` — optional; uses `@nuxt/test-utils/e2e` `setup()`, `$fetch`, `createPage`, or Playwright Test. Add browser e2e when the app shell exists; do not block early game work on it.
- `vitest.config.ts` uses Vitest `test.projects` so each file runs in exactly one environment. Do not put `@nuxt/test-utils/runtime` and `@nuxt/test-utils/e2e` in the same file.
- `package.json` needs `"type": "module"`.
- `@nuxt/test-utils/module` can be added to `nuxt.config.ts` for the DevTools Vitest integration (optional).
- Test scripts: `vitest` / `vitest run`, with project filters for `unit`, `nuxt` and `e2e`.

### What to test where

**Unit (`test/unit/`)**

- Run state machine: 100 kills in swarm → mini-boss phase → boss phase → victory.
- Swarm quota counting, mini-boss/boss health, damage and death, timer/score rules.
- Weapon pickup effects and ammo rules.
- Deterministic spawn schedules and seeded random helpers.
- Local score repository: sorting, tie-breakers, top-N truncation, corrupted data fallback, schema migration.
- Manifest validation: every shipped asset/dependency has a credit and licence entry.

**Nuxt (`test/nuxt/`)**

- Pages render with `mountSuspended`, including `/credits`, `/licences`, `/how-to-play`.
- `useScores` / storage composable returns local data and handles empty storage.
- HUD/menu components react to state updates; results screen shows score and phase reached.
- Route metadata, links and accessible names.
- `mockNuxtImport` for composables, `mockComponent` for heavy components, `registerEndpoint` for future API tests.

**Real-browser e2e (`test/e2e/`, later)**

- Routes load, navigation between pages works, a run can start and finish.
- WebGL/Three.js is **not** available in happy-dom, so rendering, touch input and performance are verified in a real browser or on a device. Keep the game loop logic separate from Three.js rendering so most rules are covered by fast unit tests.

## Local storage: scores, settings and future leaderboard

### Recommendation

Use **VueUse's storage composables** (`@vueuse/nuxt` / `@vueuse/core`, MIT) for simple localStorage-backed settings and scores, wrapped behind our own typed repository/composable. **Do not add Pinia yet.**

| Option | Verdict | Reason |
|--------|---------|--------|
| **VueUse `useLocalStorage` / `useStorage`** | **Recommended** | Reactive, SSR-safe, namespaced key, serialises JSON, handles storage events between tabs; one small MIT dependency; `@vueuse/nuxt` auto-imports it |
| Nuxt `useState` + custom persistence | Workable, no extra dependency | `useState` is reactive but **not persistent**; we would still write localStorage plumbing and sync logic ourselves. Useful for non-persistent UI state. |
| Pinia + `@pinia/nuxt` + persistence plugin | Too heavy for now | Good for a large app store, but we only have a few values; adds a store layer and another persistence plugin to vet. Reconsider only if app state grows substantially. |
| IndexedDB (`useIndexedDB` / idb-keyval) | Not needed yet | Better for large data such as replays or many records; overkill for top-10 scores and settings. |

- `@vueuse/nuxt` 15.1.0 and `@vueuse/core` 15.1.0 are MIT (checked 2026-12-28). `useLocalStorage` docs: https://vueuse.org/core/useLocalStorage/
- Nuxt state docs (for contrast): https://nuxt.com/docs/4.x/getting-started/state-management
- Gameplay/entity state still stays in plain TypeScript outside Vue; the storage layer is only for metadata between runs (scores, settings, flags).

### Namespaced keys and schema

Use one versioned prefix, for example `tank-game:v1:`:

- `tank-game:v1:scores` — recent runs and top scores, e.g. top 10 per level/mode.
- `tank-game:v1:settings` — sound volume, music volume, control preferences, reduced-motion/quality options.
- `tank-game:v1:profile` — optional local alias and seen-how-to-play flag.

Wrap reads/writes with schema validation (for example a small hand-written validator or Zod if already adopted) and a migration function. Corrupt/old data must fail soft to defaults, never crash the game. Clear/reset controls live in settings. Nothing sensitive is stored; no accounts, no email, no analytics.

### Repository boundary for a future shared leaderboard

Keep localStorage out of components and game logic. Define a typed interface such as:

```ts
export type RunResult = {
  id: string
  levelId: 'city'
  mode: 'pve'
  score: number
  phaseReached: 'swarm' | 'mini-boss' | 'boss' | 'complete'
  kills: number
  durationMs: number
  createdAt: string
  rulesVersion: string
  alias?: string
}

export interface ScoreRepository {
  getBest(levelId: string): Promise<RunResult | null>
  listRecent(levelId: string, limit?: number): Promise<RunResult[]>
  save(result: RunResult): Promise<{ personalBest: boolean }>
}
```

- **Now:** `LocalScoreRepository` implements this with VueUse/localStorage. UI reads a reactive view of local scores; the game emits a finished `RunResult`.
- **Later:** add a `RemoteScoreRepository` or `HybridScoreRepository` (local-first write, best-effort submit to a backend) and/or a separate `LeaderboardService`. The game/UI contract does not change.
- Local play must always work offline; a shared leaderboard should never block starting or finishing a run.
- A shared leaderboard is **not** in current scope. When added, plan for server-side validation/anti-cheat, abuse/reporting, display names, privacy and moderation; client-submitted scores cannot be trusted as-is.
- Include stable `levelId`, `mode`, `rulesVersion` and a run id from the start so future score boards can distinguish versions.

### Why not server storage now

- No accounts or database needed for a single-player local game.
- Keeps the first build static-hostable and free to run.
- Preserves privacy and offline play.
- The repository boundary plus stable data model is enough future-proofing for a leaderboard later.
