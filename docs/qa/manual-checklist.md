# Manual QA checklist — first release

Status checked 2026-12-29. Automated checks and a headless-Chrome smoke pass are recorded below. Real-device, gamepad and native-WebGPU checks remain unchecked for the project owner to run on hardware (this environment has no physical phone/gamepad and headless Chrome exposes no WebGPU adapter).

## Automated verification (run 2026-12-29)

- [x] `npm run test:unit` — node unit projects green (sim, AI, bosses, destructibles, full run, render, credits/assets, audio, session, orientation helper).
- [x] `npm run test:nuxt` — Nuxt component/page tests green (routes, credits/licences, profile, HUD, overlays, stage lifecycle, touch, orientation).
- [x] `npx vitest run --project e2e` — route checks for `/`, `/how-to-play`, `/credits`, `/licences`, `/play`, plus a committed bundle-size snapshot for client JS/CSS, game static assets and the initial `/play` payload (`npm run test:bundle`; fails when sizes change).
- [x] `npx nuxt typecheck` — clean.
- [x] `npm run generate` — static output builds (`.output/public`).
- [x] Static artifact scan: `.output/public/index.html`, `play/index.html`, route HTML, `licenses/`, `textures/` present; no `Tank! Tank! Tank!`, `City Run`, `Tank Rodeo` strings in shipped HTML/JS; no `research/` notes, reference images or PDFs in `.output/public`.
- [x] Public asset ledger: every file under `public/**` except `public/licenses/**` and `public/_headers` is listed in CREDITS; licence/notice files exist and are non-empty (including CC BY 3.0 for Game Icons and CC BY 4.0 for textures/original work); production dependency tree (463 installed packages; `@sentry/vue` removed) is in `THIRD-PARTY-NOTICES.md`.
- [x] Cloudflare Workers config: `wrangler.jsonc` targets `.output/public` with `drop-trailing-slash` routing and `404-page` fallback; `public/_headers` is copied into `.output/public`; `wrangler deploy --dry-run` validates the static bundle; `.github/workflows/deploy-cloudflare.yml` builds/deploys on `main` or manual dispatch with `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` secrets.
- [x] `kubectl kustomize deploy/k8s/overlays/template` renders cleanly (Kustomize v5.8.1): namespace `tank-game`, web image placeholder, `local-path` storage, ClusterIP only, no Ingress/LoadBalancer/TLS objects.
- [x] Docker build of `deploy/web/Dockerfile` succeeded from the generated `.output/public`; container runs as UID/GID `10001:10001`, `/srv` contains `index.html` and `0` `*.map` files.
- [ ] Live rollouts remain for the owner: Cloudflare Workers deploy (add GitHub secrets/variables and run the deploy workflow) and optional k3s cluster apply (namespace/secrets/DNS/Tunnel/Kustomize); placeholders are documented in `deploy/README.md`.

## Headless Chrome smoke (built static output served locally)

Chrome 159 headless, SwiftShader software GL, desktop-sized viewport. Server access log showed the three city textures requested successfully.

- [x] `/play?renderer=webgl` (forced WebGL 2): logged `tank-game renderer backend: webgl2`; start overlay rendered; Play opened the HUD with score 0, timer 1:30, Swarm quota 100, player + Alpha/Bravo/Charlie chips; synthetic W + Fire input ran the game and wingmen damaged enemies (score 60, quota 97, Alpha took damage to 92 HP); Pause showed Paused overlay; Low quality + Resume returned to play; no console errors and no 404s.
- [x] `/play` (default WebGPURenderer path): console warned WebGPU unavailable and automatically fell back to `webgl2`; same start → play → pause → resume flow worked; no console errors.
- [x] Corrupted localStorage recovery: set profile/settings/scores keys to invalid JSON and reloaded; page recovered to the Start overlay with default profile (Captain) and no console errors.
- [x] Landing page loaded with local best/top-score section and links.

Not measurable in headless smoke: native WebGPU backend rendering, real FPS on target hardware, touch/pointer feel, audio output.

## Manual device checklist (owner to complete before release)

### Desktop (Chrome/Safari/Firefox as available, landscape)
- [ ] Start → finish full run on keyboard: Swarm 100 robots → mini-boss → boss → WIN or Run Over results.
- [ ] Verify four-tank squad is visible: player tank + wingmen Alpha, Bravo, Charlie; ally chips show HP and `Respawning Ns` when a wingman is downed; wingmen lock/fire/dodge telegraphs and their kills count toward quota/boss/score.
- [ ] Wingmen do not take pickups; player can collect Rotary/Siege Rocket; friendly fire stays off; phase clear resets all four tanks.
- [ ] Retry from Results and Restart from Pause start a fresh run; Quit/Home returns to landing.
- [ ] Pause/resume works from keyboard (Esc/P), gamepad Start/Menu, HUD Pause button; tab hide / window blur auto-pauses and does not auto-resume; held inputs clear on pause.
- [ ] Gamepad: left stick/D-pad move, A/right trigger Fire, Start pauses; disconnect clears inputs safely.
- [ ] Corrupt localStorage (`tank-game:v1:profile`, `settings`, `scores`) recovers without crashing; no camera/photo permission prompts and no text-name input.
- [ ] `/credits` and `/licences` list every shipped library/asset/service and link all licence texts; no reference images or `research/` files in build output.
- [ ] Reduced-motion toggle removes screen shake; Low quality visibly reduces FX/shadows and works without errors.

### Mobile (real phone, landscape)
- [ ] Touch D-pad + Fire + Pause work; pointer up/cancel/leave releases input (no stuck movement/fire).
- [ ] Hold device upright → game auto-pauses, clears held touch input, shows “Rotate your device to landscape”; rotate back → prompt hides but game stays Paused until Resume is tapped.
- [ ] Full run and Results/Retry reachable in landscape with safe-area insets; no page scroll/zoom.

### Both renderer backends
- [ ] On a WebGPU-capable browser confirm console log `tank-game renderer backend: webgpu` and check visuals/FX match the WebGL 2 path.
- [ ] Open `/play?renderer=webgl` and confirm log `webgl2` plus forced-WebGL 2 visuals/FX; no shader/post-processing errors on either backend.
- [ ] Performance: ~60 fps desktop target and ≥30 fps on a mid-range recent phone (quality Auto/Low) on each available backend; if below target, reduce particle/debris caps or texture sizes and retest.

### Cloudflare Workers deployment verification (after owner rollout)
- [ ] Deploy workflow completes and the `workers.dev`/custom-domain URL serves `/`, `/how-to-play`, `/credits`, `/licences`, `/privacy`, `/play` and `/debug/models`, with clean URLs such as `/play` returning 200 (no trailing-slash redirect) and an unknown path returning `404.html` with status 404.
- [ ] Response headers include security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`), immutable cache on `/_nuxt/*`, one-week cache on `/models/*`, `/textures/*`, `/licenses/*` and `/favicon.svg`; no `*.map` files are deployed.
- [ ] Umami realtime shows a page visit and one allowlisted game event (`run_started`, `phase_reached`, ...); network payload contains no callsign, avatar, score or local storage data.
- [ ] A test error reaches Umami's Errors page with a sanitized stack trace (browser frames, no URL query/token/email) and the `area` tag; reports contain only scrubbed allowlisted fields.
- [ ] Blocking analytics/error domains (ad-blocker or empty build config) leaves gameplay completely unaffected; privacy page matches actual collection/hosting.

### Self-hosted k3s deployment verification (optional, after owner rollout)
- [ ] `kubectl kustomize deploy/k8s/overlays/template` renders cleanly against the filled overlay.
- [ ] If self-hosting Umami: analytics/error checks above pass against the k3s-hosted Umami URL; if using the optional Caddy web container, `schema`, headers and caching match the Cloudflare configuration.
- [ ] Backup CronJob produces `umami-*.dump` files; restore drill into a scratch database/pod succeeds.
- [ ] PostgreSQL is not reachable through Cloudflare Tunnel/LoadBalancer; the Umami dashboard is behind Cloudflare Access with only tracker/error ingest paths bypassed.

## Tuning/QA notes

- If Swarm is cleared too quickly or bosses die too fast/slow with the four-tank squad, tune the config values in `app/game/config.ts` and `app/game/levels/city.ts` (timers, boss HP 3,000/9,000, wingman formation/reaction) without changing rule code.
- Record any tuning changes and device/browser results here before deployment.
