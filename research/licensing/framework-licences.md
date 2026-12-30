# Framework and library licence check

Checked 2026-12-28; updated 2026-12-29 to match the current Nuxt + static Cloudflare Workers deployment. Re-check when versions are pinned in `package.json` / lockfile.

| Package | Current version checked | Licence | Role |
|---------|-------------------------|---------|------|
| `nuxt` | 4.7.1 | MIT | App framework: file-based routing, pages, layouts, head/meta, build, static generation |
| `vue` | 3.5.48 | MIT | Component layer for pages, menus and HUD overlays |
| `three` | 0.188.0 | MIT | WebGPU-first 3D rendering for the game (`WebGPURenderer` from `three/webgpu`, WebGL 2 fallback) |
| `@types/three` | 0.188.0 | MIT | TypeScript declarations for `three` / `three/webgpu` (dev/build-only dependency) |
| `vite` | 8.4.6 | MIT | Dev server and bundler used by Nuxt |
| `typescript` | 6.0.3 | Apache-2.0 | Type checking for app and game code (dev dependency) |
| `vue-tsc` | 3.4.5 | MIT | Type-check CLI used by `nuxt typecheck` (dev dependency) |
| `@types/node` | 26.6.12 | MIT | Node type definitions for config/tests (dev dependency) |
| `vitest` | 5.1.2 | MIT | Test runner (dev dependency) |
| `@nuxt/test-utils` | 4.5.0 | MIT | Nuxt test environment, component/Nuxt helpers and e2e setup (dev dependency) |
| `@vue/test-utils` | 2.6.0 | MIT | Component mounting wrapper used by Nuxt Test Utils (dev dependency) |
| `happy-dom` | 21.0.4 | MIT | DOM implementation for the Nuxt Vitest environment (dev dependency) |
| `@vueuse/nuxt` | 15.1.0 | MIT | Auto-imports VueUse composables, including `useLocalStorage` |
| `@vueuse/core` | 15.1.0 | MIT | Underlying VueUse composables; `useLocalStorage` persists local scores/settings |
| `zod` | 4.6.6 | MIT | Runtime config schema validation (build/config dependency) |
| `wrangler` | 4.177.0 | MIT OR Apache-2.0 | Cloudflare Workers build/deploy CLI (dev dependency) |
| `@nuxt/devtools` | 3.4.5 | MIT | Development-only Nuxt debugging UI (dev dependency) |
| `chrome-devtools-mcp` | 1.17.0 | BSD-3-Clause | Development-only Chrome DevTools MCP server launched by repo `opencode.json` via `npx` (not shipped) |
| Umami (self-hosted server) | 3.5.1 | MIT | Self-hosted cookieless analytics + browser error tracking; not bundled in the site, listed as a service in CREDITS |
| Cloudflare Workers Static Assets | hosted service | Commercial service | Static hosting, caching and custom-domain delivery (Cloudflare terms, listed in CREDITS) |

Sources:

- Nuxt rendering modes: https://nuxt.com/docs/4.x/guide/concepts/rendering
- npm package metadata via `npm view` on 2026-12-28, refreshed as dependencies changed.

## Notes

- MIT permits use, copying, modification, merging, publishing, distribution, sublicensing and sale, provided the copyright and permission notice are included. It is compatible with the project's MIT code licence.
- TypeScript is Apache-2.0; keep its notice and do not mix its licence with project-code claims. It is a build-time dependency and does not ship in the game bundle.
- Any additional Nuxt modules, icon packs, font packages, PWA plugins or test frameworks must be added to this table and checked before use. Check both the package licence and any bundled assets.
- Umami is external to this repository and is a self-hosted service; only its browser tracker is loaded when configured with a valid URL and website ID.
- Nuxt UI / Nuxt Icon and similar modules are optional and add icon/font licence obligations; do not add them unless needed.

## Rendering split

- Content pages (`/`, `/credits`, `/how-to-play`, `/privacy`) are prerendered/static for fast first paint and link sharing.
- `/play` is client-only. The Three.js scene and game loop are created in the browser only, with no server-side access to `window`, `document` or WebGL.
- The static site is generated with `nuxt generate` and deployed from `.output/public` to Cloudflare Workers Static Assets.
- Three.js is lazy-loaded on entering the game page so the landing/credits pages do not pay the 3D bundle cost.

## Vue / Three.js boundary

- Vue owns: page shell, landing page, play/pause/settings/results screens, HUD overlay, credits and licence pages.
- Three.js owns: scene, camera, renderer, tank, enemies, physics, particles, collision, audio playback and the animation loop.
- Game state (entity transforms, health, cooldowns, projectiles) lives in plain TypeScript modules and is not stored in Vue reactivity.
- Only display-level values (timer, score, health, weapon name, game phase) cross into Vue, updated at a low rate (for example 5–10 Hz) or written directly to HUD elements. Do not make every enemy or bullet reactive.
- `app/game/` must not import from `vue` or `nuxt`; this keeps it testable and portable.
- Input layer maps keyboard, touch and Gamepad API events into one shared set of game actions.
