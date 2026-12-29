# Decision log

This file separates what the user has explicitly decided from proposals that are still open.
Last updated: 2026-12-28.

## Locked requirements (stated by the user)

| # | Decision | Notes |
|---|----------|-------|
| 1 | Make an original game inspired by *Tank! Tank! Tank!* | Do not copy its name, characters, artwork, audio, or other protected material. |
| 2 | Build with Three.js and run in a web browser | Mobile support is required or strongly desired; keep the game simple. |
| 3 | Reusable, remixable, redistributable asset policy | Confirmed 2026-12-28. Code: **MIT**. Our original assets (models, textures, audio, UI, writing): **CC BY 4.0**. Third-party assets: **CC0, CC BY 4.0 or CC BY 3.0**. CC BY-SA 4.0 only as a deliberate exception. Avoid NC, ND, GPL-art and no-redistribution licences (for example Quaternius QAL packs, stock licences that forbid raw redistribution). Hosting and republishing the assets must be allowed. Record provenance for every file. |
| 4 | Gamepad support is an ideal | Web Gamepad API is the expected route; verify in implementation. |
| 5 | Long-term modes: PVP, Team PVP and PVE | Only PVE is in scope now. |
| 6 | Long-term: multiple levels | Only one level is in scope now. |
| 7 | Each level is a small, defined area | Do not design an open world; focus on one compact arena/location first. |
| 8 | Settings include a city, ruins, etc. | The city and ruins are the reference locations the user named. **The first level is the city** (chosen 2026-12-28). |
| 9 | Game language: English | All player-facing text, menus, HUD and instructions must be in English. |
| 10 | Keep research in `/research` | Includes images, notes, sources and refinements; the folder will also support later code work. |
| 11 | Dedicated **Credits** and **Licences** pages | User explicitly wants both pages, organised by category such as libraries, 3D models, textures, audio, fonts/UI and original work. |
| 12 | One run = **100-enemy swarm → mini-boss → boss** | Confirmed 2026-12-28. One compact city arena hosts all three stages in sequence. |
| 13 | **Arcade controls and auto-aim only** | Confirmed 2026-12-28. Inputs are forward, reverse, left, right and Fire. No manual aim. The cannon pitches up/down automatically and locks onto enemies in a narrow central field; positioning the tank selects targets. Keep as close to the arcade as possible. |
| 14 | **Original game, not a clone; no reference IP or clone-style name** | Confirmed 2026-12-28. Do not use "City Run", *Tank! Tank! Tank!* or any repeated-word/clone-style title, logo, characters, enemies, weapons, UI, audio, art or trade dress. Public name is not chosen yet; `tank-game` is only the internal repository/placeholder name. Final naming needs an originality/trademark check before launch. |
| 15 | **Local player profile: preset callsign + preset avatar now; typed names and camera/photo avatars later** | Confirmed 2026-12-28. The first release lets the player pick one generic callsign from a preset list (Captain, Gunner, Commando, Bob, and similar) and one original preset avatar, stored locally and shown in HUD/results/local scores. **No free-text name input now.** Custom typed names and camera/photo avatars are future extensions only: no camera access, upload, photo storage or permissions now, and no copying the reference's NamCam branding/frames/presentation. |
| 16 | **Self-hosted hosting, analytics and error logging on Kubernetes** | Requested 2026-12-28. Primary hosting is the user's own k3s cluster managed with Rancher, behind Cloudflare Tunnel; workloads and databases can share one namespace; an in-cluster mailserver handles email. Add privacy-friendly, cookieless analytics and client error logging, self-hosted where possible, with no PII/callsigns/avatars/scores/profile sent and no gameplay breakage if telemetry fails. Stack confirmed 2026-12-28: **Umami** (MIT; Nuxt official `useHead` script snippet + allowlist wrapper) + **GlitchTip** (MIT, Sentry-compatible with `@sentry/vue` client plugin; no Sentry cloud/account) + shared PostgreSQL + Caddy, plus `/privacy` page. Cloudflare Tunnel fronts the services; Cloudflare Access protects dashboards. Remaining deployment details (domain, registry, SMTP/admin email, backups, Access policy) await confirmation. |
| 17 | **Landscape-first stage; per-phase timers/respawn accepted as config values** | Confirmed 2026-12-28. Desktop fills a landscape game viewport; phones play in landscape; portrait-held touch devices auto-pause behind a rotate-to-landscape prompt and stay paused until Resume. Per-phase timers (90/60/90 seconds), 100 HP, 2s respawn and −5s timer penalty are accepted "for now" and must stay tunable in config without changing rule code. |
| 18 | **Four-tank MVP squad: player + 3 AI wingmen** | Confirmed 2026-12-28. AI wingmen are part of the MVP (not future-only): one local human + three AI tanks (working callsigns Alpha/Bravo/Charlie) using the same movement, auto-aim corridor, damage and respawn rules through deterministic per-participant commands. Friendly fire off; wingman kills/damage count; wingmen use default Cannon only and do not collect pickups; wingman deaths cost no timer and respawn after 5s; player death retains −5s rule. Future online co-op can replace AI seats with remote humans and keep AI in remaining seats. |
| 19 | **Renderer: WebGPU-first via Three.js `WebGPURenderer` with automatic WebGL 2 fallback** | Confirmed 2026-12-28. Use `three/webgpu` `WebGPURenderer` (auto-falls back to WebGL 2; `forceWebGL: true` for QA) with built-in materials/TSL-compatible features only; no `ShaderMaterial`, `onBeforeCompile`, or WebGL-only `EffectComposer`. Test both WebGPU and forced WebGL 2 paths before release. |

## Technical direction

- Use **Nuxt (Vue 3)** for the site shell, file-based page routing, layouts, head/meta and static generation.
- Use **Three.js** for the game itself.
- Keep the Three.js scene, game loop and entity state in plain TypeScript, outside Vue reactivity. Vue renders pages, menus, HUD overlays, pause/settings, results and credits/licence pages.
- The game page is loaded client-side only; the first version should build as a static site if practical.
- Package licences checked 2026-12-28: Nuxt, Vue, Three.js and Vite are MIT; TypeScript is Apache-2.0; Pinia (optional) is MIT. Details: [framework licences](../licensing/framework-licences.md).
- Testing: **Vitest + `@nuxt/test-utils`** (plus `@vue/test-utils` and `happy-dom`), with separate unit, Nuxt and optional e2e test projects.
- Local scores/settings: use **VueUse `useLocalStorage`** behind a typed `ScoreRepository` / composable; no Pinia and no backend for the first version.
- Shared leaderboard: explicitly **out of scope now**, but keep `RunResult` IDs, `levelId`, `mode` and `rulesVersion` and a repository interface so it can be added later without reworking the game. See [storage and testing plan](../refinements/storage-and-testing.md).
- Hosting/observability: primary deploy target is the user's Kubernetes cluster. Self-hosted **Umami** (cookieless analytics; PostgreSQL) and **GlitchTip** (error logging; Sentry-SDK compatible, `@sentry/vue`, PostgreSQL) are proposed; static web container via Caddy. `/privacy` page documents actual data. No telemetry PII; no third-party analytics/error SaaS; no session replay; game works if telemetry is blocked/down. See [observability and hosting plan](../refinements/observability-and-hosting.md).

## Future directions (wanted eventually, not planned or built yet)

The user wants these possible later; the first release must keep seams open without implementing them:

- **More levels/themes:** ruins, industrial complex and other city or non-city locations. Levels should be data packages, not engine rewrites.
- **Online co-op (drop-in/drop-out seats, Rocket League-style):** arcade-style online co-op joinable later by a shared room code; a remote human can drop in mid-run and take over an AI wingman's live tank, and if they leave/disconnect the AI takes that seat back over while the run continues. AI fills any seat without a human. AI wingmen themselves ARE in the MVP now; no backend, lobby, room codes, seat-handover or netcode are built yet.
- **Other modes:** PVP, Team PvP and other rulesets built on the same tank/input/arena systems. No mode-select UI or team logic now.
- **Shared leaderboards/accounts/cloud saves:** later extension of the local score repository; local single-player stays network-independent.
- **Free-text custom display names:** later, with trimming, length/Unicode rules, safe rendering, profanity filtering/moderation and (before online use) uniqueness rules. Profile name union is ready for a future `kind: 'custom'`; no text input now.
- **Camera/photo avatars:** the arcade original's photo-avatar idea could be added later as our own original feature (explicit consent, local image storage, delete option, future moderation/privacy), without reworking the local profile, HUD or results. It is not built now and must not copy NamCam branding, frames or presentation.
- **WebGPU:** primary renderer via Three.js WebGPURenderer with automatic WebGL 2 fallback (not future-only); gameplay never depends on GPU compute APIs. WebGPU for ML inference is only relevant if Jev/local models are explored later.
- **Jev / ML-based wingman personalities:** user asked about Jev (TypeSafe AI structured-decision models) and WebGPU for AI. Decision: MVP AI wingmen stay deterministic, rule-based CPU logic; no ML/Jev in the hot loop. Revisit later as an optional experiment (e.g. low-frequency formation/target-preference "personality" chosen by Jev, with rule-based fallback; licence/weights/API key/privacy reviewed) — not an MVP requirement.
- **Other optional ideas:** more tanks/garages, upgrades, additional weapons, gamepad vibration, PWA/offline install.

Seams kept in the design (cheap, no feature work): data-driven `LevelDefinition` and ordered `PhaseDefinition` lists; `GameModeDefinition` rulesets; participant slots + per-tick command frames; deterministic/serialisable simulation core; `RunResult` with registry `levelId`/`mode` IDs and `rulesVersion`; `ScoreRepository` boundary; credits manifest supporting multiple levels. See design spec §8.10.

## Working assumptions (not yet explicitly approved)

These are proposed defaults. They can be changed by the user and should not be treated as locked.

- **Landscape-first stage (confirmed 2026-12-28):** desktop fills the landscape game viewport; phones play in landscape with safe-area insets; a portrait-held touch device auto-pauses behind a blocking "Rotate your device to landscape" prompt and stays paused until Resume after rotating back. No portrait gameplay layout.
- PVE four-tank squad for the first playable version: one local human + three AI wingmen (confirmed MVP). Remote/online cooperative play is a later extension.
- A run should be short and arcade-like, with a clear start, escalation and win/lose result.
- **Steering mapping (confirmed 2026-12-28):** left/right turn the tank hull with the camera following; up/down drive forward/reverse along the hull heading. No strafing. Touch, keyboard and gamepad controls share one input layer; see [controls](controls.md).
- The game runs without a backend account or login.

## Open decisions

- Visual identity (tank colour, final public name, enemy/boss names and look) — proposed in the design spec; landscape framing is confirmed.
- **Name research note — Tank Rodeo / tank.rodeo:** preliminary conflict check found no video game with the exact name; `tank.rodeo` was unregistered on 2026-12-28. Same phrase is used by real-life tank-ride attractions in Hungary and informally in GTA stunt videos. **User declined it as a working title (2026-12-28); it stays a research note only.** No public title has been chosen. Formal trademark search and manual social-handle check are still recommended before launch. See [name check](../naming/tank-rodeo.md).
- How much city destruction is needed: cosmetic hit reactions plus a few hero collapses (proposed) versus broad arena reshaping.
- Target performance envelope (phones, desktop, minimum frame rate) and how to verify it.
- Exact non-timer tuning values, drop rates and scoring constants (initial values proposed in the spec; tune in playtesting). Per-phase timers (90/60/90), 100 HP, 2s respawn and −5s timer penalty are accepted for now as config values (confirmed 2026-12-28), tunable without code changes to rules.
- Which specific CC0/CC BY models, textures and audio files are selected.
- **Observability/Kubernetes:** confirm Umami + GlitchTip as the self-hosted stack; supply or defer hostnames/domain, ingress class, TLS/cert-manager setup, storage class, PostgreSQL choice, secret mechanism, container registry, admin email/SMTP, retention/backups and whether cookieless analytics is acceptable without a consent gate. See [observability and hosting plan](../refinements/observability-and-hosting.md).

## Change history

- 2026-12-28: Initial requirements captured.
- 2026-12-28: User clarified that levels are small, defined areas and named city and ruins as settings.
- 2026-12-28: User requested that the game be in English.
- 2026-12-28: User requested that all research be stored in a project `/research` directory.
- 2026-12-28: User chose the **city** as the first level and suggested stock texture sites. Licence review found that most suggested sites are not CC0.
- 2026-12-28: User asked for a less strict alternative to CC0 that still allows reuse, remixing, redistribution and credit, and asked how 3D models fit. Recommended CC BY 4.0 (with CC0 allowed), code under MIT, and CC0/CC BY 4.0/3.0 model sources.
- 2026-12-28: User proposed Vue as the framework and Nuxt for page-based routing. Accepted as the technical direction: Nuxt/Vue for the site and Three.js for the game, with a strict boundary between them.
- 2026-12-28: User approved the CC0 + CC BY asset policy, requiring that assets can be hosted and republished, and requested dedicated Credits and Licences pages grouped by category.
- 2026-12-28: User confirmed the run structure: 100-enemy swarm → mini-boss → boss.
- 2026-12-28: User specified arcade controls: forward, back, left, right and shoot; cannon auto-aims vertically and locks onto enemies in a narrow central field. No manual aim. Took precedence over the earlier assisted-aim proposal.
- 2026-12-28: User confirmed Vitest + `@nuxt/test-utils`, local scores via VueUse behind a repository, and a future (not current) shared leaderboard.
- 2026-12-28: User asked to keep future levels, online co-op with room codes and AI allies, PvP/Team PvP and shared leaderboards open as options without planning/building them now. Design spec §8.10 and the future-directions list above added.
- 2026-12-28: User rejected "City Run", "Tank! Tank! Tank!" and clone-style names/IP. Working title "City Run" removed; public name is undecided and the spec/rules were updated with an originality/naming section.
- 2026-12-28: User requested an optional display name and preset avatar picker now, with camera/photo avatars kept as a future possibility only. Player profile section and avatar union seam added to the design spec.
- 2026-12-28: User clarified that free-text name entry is for the future only; the first release should use a preset list of generic names such as Captain, Gunner, Commando and Bob. Profile updated to callsign-picker only with a future `custom` name seam.
- 2026-12-28: User asked for a check of "Tank Rodeo" / `tank.rodeo`. Preliminary scan found no game with that name and the domain unregistered, but non-game uses exist. User declined it as a working title; kept as a note only.
- 2026-12-28: User requested self-hosted site analytics and error logging on their Kubernetes cluster if possible. Added Umami + GlitchTip recommendation, privacy/data rules, `/privacy` page and Kubernetes deployment tasks to the spec/plan; cluster-specific details still open.
- 2026-12-28: User supplied cluster details: k3s managed via Rancher, Cloudflare Tunnel for domains/routing, databases runnable in the same namespace, in-cluster mailserver for email. Plan updated to shared-namespace PostgreSQL, ClusterIP services routed by Cloudflare Tunnel (no cert-manager), Cloudflare Access for dashboards, SMTP via mailserver, k3s local-path backups.
- 2026-12-28: User chose **landscape** framing and accepted the per-phase timers/respawn rule for now, requiring timers stay in config. Spec/plan updated; portrait-first calls removed.
- 2026-12-28: User confirmed the self-hosted analytics/error stack: Umami + GlitchTip, integrated via Umami's `useHead` snippet and `@sentry/vue` client plugin (no Sentry cloud/account), plus `/privacy`.
- 2026-12-28: User confirmed steering: left/right turns the tank hull with camera following, up/down drives forward/reverse (no strafing). User is now reviewing the spec and plan before approval/implementation.
- 2026-12-28: User required AI wingmen in the MVP with a team of 4 (player + 3 AI). Spec/plan updated: squad starts, deterministic WingmanController, team objectives, ally HUD, pickup restrictions, AI respawn rules, boss HP scaled for four tanks.
- 2026-12-28: User asked about WebGPU for AI and Jev models. Agreed: rule-based deterministic wingmen; add Jev as a future optional experiment only. User prefers WebGPU-first rendering with WebGL 2 fallback → spec/plan switched from direct WebGLRenderer to `three/webgpu` WebGPURenderer with auto WebGL 2 fallback and dual-backend QA.
