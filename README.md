# tank-game

Working repository for an original browser tank game, inspired by the pick-up-and-play arcade co-op of *Tank! Tank! Tank!* (Namco Bandai, 2009). The public title is not chosen yet; `tank-game` is only the internal codename.

The first release is planned as a free, English-language PvE browser game for desktop and mobile, landscape-first:

- a four-tank squad: one human player plus three AI wingmen (Alpha, Bravo, Charlie)
- one compact city arena and one run: 100-robot swarm -> mini-boss -> boss
- forward, reverse, steering and Fire, with a narrow auto-aim lock corridor and no manual aiming
- Nuxt 4 / Vue 3 site, Three.js 0.188 via `WebGPURenderer` (WebGPU first, automatic WebGL 2 fallback), and a plain-TypeScript deterministic simulation core
- local-only profile, scores and settings, plus self-hosted Umami analytics and GlitchTip error reporting
- static site deployed on self-hosted Kubernetes (k3s/Rancher) behind Cloudflare Tunnel

Status: the MVP implementation is complete on `feat/mvp` (one city level, four-tank squad, three phases, WebGPU-first renderer with WebGL 2 fallback, self-hosted analytics/error tracking and k3s deployment assets). The public title, live cluster rollout and real-device manual QA are still pending; see `deploy/README.md` and `docs/qa/manual-checklist.md`.

## Docs

- [Design spec](docs/superpowers/specs/2026-12-28-browser-tank-game-design.md): the full game, technical and deployment design.
- [Implementation plan](docs/superpowers/plans/2026-12-28-browser-tank-game-implementation.md): 17-task TDD implementation plan.
- [Deployment runbook](deploy/README.md): k3s/Rancher assets, Cloudflare Tunnel/Access, source maps, backups and restore.
- [Manual QA checklist](docs/qa/manual-checklist.md): automated evidence and owner-pending hardware/live checks.
- [Research pack](research/README.md): research notes and sources.
- [Decisions log](research/refinements/decisions.md): locked requirements, future directions and change history.

## Development

```bash
npm ci
npm run dev       # local dev server
npm run generate  # static build into .output/public
npm test          # unit + Nuxt + e2e tests
npm run test:bundle  # build and snapshot game download sizes
npx nuxt typecheck
```

The bundle-size test snapshots client JS/CSS, game static assets and the initial `/play` payload. If the numbers change it fails with a diff; update the baseline intentionally with `npm run test:bundle -- -u`.

Use `/play?renderer=webgl` to force the WebGL 2 fallback for QA. Dev/test defaults leave Umami and GlitchTip endpoints empty, so no tracker or error-report requests are made.

## Repository layout

```text
app/                      Nuxt/Vue site, game simulation, renderer, HUD and overlays
deploy/                   Caddy web image, k3s manifests, GlitchTip wrapper chart and runbook
docs/superpowers/specs/   design spec
docs/superpowers/plans/   implementation plan
docs/qa/                  automated evidence and manual checklist
public/                   textures and licence/notice files
scripts/                  third-party notices generator
test/                     unit, Nuxt and e2e tests
research/                 research notes, sources and decisions (text only)
```

## Reference material and copyright

The research studied screenshots, flyers, contact sheets, press scans and manuals from the original arcade game. Those files remain the property of Namco Bandai / Bandai Namco and their respective publishers and photographers. They are kept locally for private study only and are excluded from git through `.gitignore`. They are not game assets, must not be shipped, traced into final art or reused in promotional material, and are never part of the build.

The committed text files in `research/reference-images/manifest.md`, `research/source-notes/` and `research/footage/` contain only links, provenance records and notes.

## Licence policy

- Code: MIT.
- Original assets (models, textures, audio, UI, writing): CC BY 4.0.
- Third-party assets: CC0, CC BY 4.0 or CC BY 3.0 only, with CC BY-SA 4.0 as a deliberate exception only.
- Every dependency and asset is listed on the site's `/credits` and `/licences` pages from one manifest (`app/data/credits.ts`). Regenerate `public/licenses/THIRD-PARTY-NOTICES.md` with `npm run licences:notices` when dependencies change.
