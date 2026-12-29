# Framework and library licence check

Checked 2026-12-28 against npm registry metadata (`npm view <package> version license`) and Nuxt's rendering documentation. Re-check when versions are pinned in `package.json` / lockfile.

| Package | Current version checked | Licence | Role |
|---------|-------------------------|---------|------|
| `nuxt` | 4.7.1 | MIT | App framework: file-based routing, pages, layouts, head/meta, build, static generation |
| `vue` | 3.5.48 | MIT | Component layer for pages, menus and HUD overlays |
| `three` | 0.188.0 | MIT | WebGPU-first 3D rendering for the game (`WebGPURenderer` from `three/webgpu`, WebGL 2 fallback) |
| `@types/three` | 0.188.0 | MIT | TypeScript declarations for `three` / `three/webgpu` (dev/build-only dependency; three's npm package ships no declarations) |
| `vite` | 8.4.6 | MIT | Dev server and bundler used by Nuxt |
| `typescript` | 6.0.3 | Apache-2.0 | Type checking for app and game code (7.x native compiler not yet supported by vue-tsc 3.4.5) |
| `vue-tsc` | 3.4.5 | MIT | Type-check CLI used by `nuxt typecheck` (dev dependency) |
| `@types/node` | 26.6.12 | MIT | Node type definitions for config/tests (dev dependency) |
| `pinia` | 4.1.1 | MIT | Optional state store; **not required for the first version** |
| `vitest` | 5.1.2 | MIT | Test runner (dev dependency) |
| `@nuxt/test-utils` | 4.5.0 | MIT | Nuxt test environment, component/Nuxt helpers and e2e setup (dev dependency) |
| `@vue/test-utils` | 2.6.0 | MIT | Component mounting wrapper used by Nuxt Test Utils (dev dependency) |
| `happy-dom` | 21.0.4 | MIT | DOM implementation for the Nuxt Vitest environment (dev dependency) |
| `playwright-core` / `@playwright/test` | 1.66.1 | Apache-2.0 | Optional real-browser e2e tests; add only when needed (dev dependency) |
| `@vueuse/nuxt` | 15.1.0 | MIT | Auto-imports VueUse composables, including `useLocalStorage` |
| `@vueuse/core` | 15.1.0 | MIT | Underlying VueUse composables; `useLocalStorage` persists local scores/settings |
| `@pinia/nuxt` | 1.0.4 | MIT | Optional Pinia integration; not planned for the first version |
| `@sentry/vue` | 11.29.0 | MIT | Browser/Vue error reporting SDK pointed at self-hosted GlitchTip (no tracing/replay; scrubbed) |
| Umami (self-hosted server) | 3.5.1 (latest noted 2026-12) | MIT | Cookieless site + game-event analytics; app + PostgreSQL 12.14+; not bundled in browser |
| GlitchTip (self-hosted server) | 7.x (7.0.1 noted 2026-11) | MIT | Sentry-SDK-compatible error tracking; official Kubernetes Helm chart; PostgreSQL 14+, Valkey optional; not bundled in browser |
| PostgreSQL | 17-alpine (pinned at deploy) | PostgreSQL Licence (BSD-like) | Database for Umami and GlitchTip |
| Caddy | 2.x-alpine (pinned at deploy) | Apache-2.0 | Static site container |
| GlitchTip CLI (`glitchtip-cli`) | beta (install at deploy) | MIT (per GlitchTip migration notes; verify before adoption) | Build/deploy-only source-map inject/upload; no runtime dependency |
| `@sentry/cli` | 4.9.0 | FSL-1.1-Apache-2.0 | **Not required**; FSL source-available licence; avoided in favour of `glitchtip-cli` |
| `@sentry/nuxt` | 11.29.0 | MIT | Official Sentry Nuxt SDK; evaluated, not used (client plugin `@sentry/vue` is simpler for static client-only game + GlitchTip) |
| `nuxt-umami` | 3.2.1 | MIT | Community Umami Nuxt module; evaluated, not used (official `useHead` snippet + our allowlist wrapper is simpler) |
| `@nuxtjs/plausible` | 5.0.0 | MIT | Plausible Nuxt module; considered only if Plausible CE were chosen (server is AGPLv3 + ClickHouse) |

Sources:

- Nuxt rendering modes: https://nuxt.com/docs/4.x/guide/concepts/rendering
- npm package metadata via `npm view` on 2026-12-28.

## Notes

- MIT permits use, copying, modification, merging, publishing, distribution, sublicensing and sale, provided the copyright and permission notice are included. It is compatible with the proposed MIT code licence for the project.
- TypeScript is Apache-2.0; keep its notice and do not mix its licence with project-code claims. It is a build-time dependency and does not ship in the game bundle.
- Any additional Nuxt modules, icon packs, font packages, PWA plugins or test frameworks must be added to this table and checked before use. Check both the package licence and any bundled assets.
- Nuxt UI / Nuxt Icon and similar modules are optional and add icon/font licence obligations; do not add them unless needed.

## Proposed rendering split

- Content pages (`/`, `/credits`, `/licences`, `/how-to-play`) can be prerendered/static for fast first paint and link sharing.
- `/play` is client-only. The Three.js scene and game loop are created in the browser only, with no server-side access to `window`, `document` or WebGL.
- To keep hosting simple, generate a static site (`nuxt generate`) and load the game component client-side only, for example with `<ClientOnly>` around a `.client.vue` component. If we later deploy a Node server, `/play` can also use route rule `ssr: false`.
- Three.js is lazy-loaded on entering the game page so the landing/credits pages do not pay the 3D bundle cost.

## Vue / Three.js boundary

- Vue owns: page shell, landing page, play/pause/settings/results screens, HUD overlay, credits and licence pages.
- Three.js owns: scene, camera, renderer, tank, enemies, physics, particles, collision, audio playback and the animation loop.
- Game state (entity transforms, health, cooldowns, projectiles) lives in plain TypeScript modules and is not stored in Vue reactivity.
- Only display-level values (timer, score, health, weapon name, game phase) cross into Vue, updated at a low rate (for example 5–10 Hz) or written directly to HUD elements. Do not make every enemy or bullet reactive.
- `app/game/` (or a top-level `game/` folder) must not import from `vue` or `nuxt`; this keeps it testable and portable.
- Input layer maps keyboard, touch and Gamepad API events into one shared set of game actions.
