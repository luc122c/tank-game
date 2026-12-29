# Research pack: an original browser tank game inspired by *Tank! Tank! Tank!*

Status: research in progress. No game design spec has been approved yet.

This folder collects the research for a small Three.js game for desktop and mobile browsers. The game is an original PvE experience inspired by the arcade game *Tank! Tank! Tank!* (Namco Bandai, 2009): a tank fights giant mechanical monsters in a compact, destructible environment. The current scope is one level and PvE only. The first level is set in the **city**. The long-term modes are PVP, Team PVP and PVE. Player-facing text must be in English. Code is MIT, original assets are CC BY 4.0, and third-party assets are CC0, CC BY 4.0 or CC BY 3.0. Every library and asset is recorded on the site's Credits and Licences pages.

## Start here

- [Findings](source-notes/findings.md) — what the game does, what its versions share, and what matters for our adaptation.
- [Sources](source-notes/sources.md) — every site, document, video and image source used, with links and reliability notes.
- [Reference image manifest](reference-images/manifest.md) — what each image shows and its rights status.
- [Stock texture source review](licensing/stock-sources-review.md) — which suggested sites are CC0, which are not, and better CC0-first alternatives.
- [Licence strategy](licensing/licence-strategy.md) — CC BY 4.0 vs CC BY-SA/NC/ND, and how the same rule applies to 3D models.
- [Framework licence check](licensing/framework-licences.md) — Nuxt, Vue, Three.js and Vite licences plus the Vue/Three.js boundary.
- [Decisions and open questions](refinements/decisions.md) — locked user requirements, working assumptions and unresolved choices.
- [Credits and Licences page plan](refinements/credits-and-licences-pages.md) — how `/credits` and `/licences` will be organised from one asset manifest.
- [Storage and testing plan](refinements/storage-and-testing.md) — Vitest + Nuxt Test Utils, local score storage with VueUse, and the future leaderboard boundary.
- [Controls and auto-aim](refinements/controls.md) — the locked arcade control model: forward, reverse, steer, Fire, and auto-lock in a central corridor.
- [Name check: Tank Rodeo / tank.rodeo](naming/tank-rodeo.md) — preliminary conflict scan (no game found; domain unregistered; non-game uses noted; declined as title, kept as note only).
- [Observability and Kubernetes hosting](refinements/observability-and-hosting.md) — self-hosted Umami analytics + GlitchTip error logging recommendation, privacy rules and deployment questions.

## Folder map

```text
research/
  README.md
  source-notes/
    findings.md
    sources.md
    tank-tank-tank-operators-manual.pdf          # local only, gitignored
    bandai-namco-press-release-2009-09-09.pdf    # local only, gitignored
    bandai-namco-press-release-2009-09-09-page1.png  # local only, gitignored
  reference-images/
    manifest.md
    ... reference stills, cabinet photos, flyers and contact sheets (local only, gitignored)
  refinements/
    decisions.md
    credits-and-licences-pages.md
    storage-and-testing.md
    controls.md
    observability-and-hosting.md
  licensing/
    stock-sources-review.md
    licence-strategy.md
    framework-licences.md
  naming/
    tank-rodeo.md
  footage/
    README.md
  ../docs/superpowers/specs/
    2026-12-28-browser-tank-game-design.md
```

## Rights warning

Reference images, scanned documents and footage are **not game assets**. They remain the property of Namco Bandai / Bandai Namco, their photographers, publishers or uploaders. They are stored locally only, for private study of scale, composition, colour, HUD layout and game flow, and are **excluded from git** via `.gitignore`. None of them may be committed, shipped, traced into final art, or reused in promotional material. Only the text notes and provenance manifests are committed. Final game assets need their own provenance records in the credits/licence manifest.

## Asset policy (locked 2026-12-28)

- **Code:** MIT.
- **Our original assets** (models, textures, audio, UI, writing): CC BY 4.0.
- **Third-party assets:** CC0, CC BY 4.0 or CC BY 3.0; CC BY-SA 4.0 only as a deliberate exception.
- **Avoid:** NC, ND, GPL-art and no-redistribution licences (for example Quaternius QAL packs).
- **Required:** hosting and republishing the assets must be allowed; `/credits` and `/licences` pages, generated from one manifest.

## Current scope reminder

- Now: PVE, one small defined area in the **city**, one local player, English, desktop and mobile browser, gamepad support if feasible.
- Design spec draft: [`docs/superpowers/specs/2026-12-28-browser-tank-game-design.md`](../docs/superpowers/specs/2026-12-28-browser-tank-game-design.md) (awaiting approval).
- Now includes a local player profile: pick a generic callsign from a preset list (Captain, Gunner, Commando, Bob, etc.) and an original preset avatar, shown in HUD/results/local scores. No free-text name entry in this release.
- Kept open for later, not planned yet: more levels (ruins, industrial complex, etc.), online co-op with room codes and AI allies, PvP/Team PvP, shared leaderboards, free-text custom names, camera/photo avatars and other optional modes.
- Public name: **not chosen yet**; "City Run", *Tank! Tank! Tank!* and clone-style names/IP are rejected. `tank-game` is only the internal placeholder.
- The arcade-only reference media stored here is research only and is never shipped or shown as game art.
