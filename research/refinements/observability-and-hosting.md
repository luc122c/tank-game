# Self-hosted analytics, error logging and Kubernetes hosting

Researched 2026-12-28 after the user asked for site analytics and error logging, self-hosted on their Kubernetes cluster if possible. No services or manifests have been deployed yet.

## Recommendation

| Need | Recommended tool | Licence | Why |
|------|------------------|---------|-----|
| Site + game analytics | **Umami** (self-hosted) + PostgreSQL | MIT | Cookieless, privacy-friendly, only app + Postgres, supports automatic SPA pageviews and custom events (`umami.track(name, data)`), no session replay required, self-hosted edition is the full product. |
| Error logging | **GlitchTip** (self-hosted) + PostgreSQL | MIT | Sentry-SDK compatible; official Helm chart; smaller than self-hosted Sentry (roughly 512 MiB RAM recommended, 1M events/month ≈ 30 GB disk); works with `@sentry/vue`; source maps via MIT `glitchtip-cli` (beta) or Sentry CLI. Valkey optional and can be disabled (Postgres-backed queue). |
| Static site host | **Caddy** container in Kubernetes serving `nuxt generate` output | Apache-2.0 (Caddy) | Tiny static container; no gameplay backend. |
| Browser error SDK | `@sentry/vue` 11.29.0 | MIT | Vue error handler + browser global errors; point DSN at self-hosted GlitchTip; disable tracing/replay/breadcrumbs. |

Both main tools are MIT and data stays in the owner's cluster. No accounts, cookies or PII should be sent from the game.

## Nuxt integration fit (checked 2026-12-28)

| Tool | Nuxt fit | Licence | Verdict |
|------|----------|---------|---------|
| **Umami** | Official Umami docs show a plain Nuxt `app.head.script`/`useHead` snippet; SPA route tracking works out of the box. Community modules exist: `nuxt-umami` 3.2.1 (MIT, SSR, `umTrackEvent`, proxy mode) and `nuxt-umami-plugin` (Nuxt 4, proxy, consent mode). Nuxt Scripts also has a `umamiAnalytics` registry composable. | Umami MIT; `nuxt-umami` MIT | **Chosen with plain `useHead` + tiny allowlist wrapper.** Fewer dependencies, exact privacy control, no risk of a community module lagging Umami v3. Can switch to `nuxt-umami` later if desired. |
| **Plausible CE** | `@nuxtjs/plausible` 5.0.0 (MIT) is a polished first-party-style Nuxt module (auto pageviews, composables, SSR, optional proxy). Nuxt Scripts also supports Plausible. | Server AGPLv3; tracker/module MIT | Best "Nuxt module" experience, but server needs ClickHouse + PostgreSQL and is copyleft; not chosen over Umami for a small k3s footprint. |
| **Matomo** | Community modules (`nuxt-matomo`, `@openmost/nuxt-matomo`) and Nuxt Scripts registry; more configuration. | Server GPLv3 | Heavier PHP/MySQL stack with cookie/IP defaults; not chosen. |
| **GlitchTip + `@sentry/vue`** | Nuxt client plugin attaching to `vueApp` + official Vue SDK; GlitchTip accepts Sentry envelopes. Source maps via `glitchtip-cli` (MIT beta). | GlitchTip MIT; `@sentry/vue` MIT | **Chosen.** Official `@sentry/nuxt` 11.29.0 (MIT) exists and is excellent for full SSR/Nitro apps, but our game page is static/client-only and GlitchTip is error-only, so a client plugin avoids server instrumentation and Sentry CLI (FSL) coupling. |
| **Bugsink** | Sentry SDK compatible. | PolyForm Shield 1.0.0 | Simpler single container, but not OSI open source and less featureful; GlitchTip preferred. |

## Owner's cluster facts (supplied 2026-12-28)

- **k3s** cluster managed with **Rancher**.
- Behind **Cloudflare Tunnel**: domains/hostnames can be attached to in-cluster services easily; TLS terminates at Cloudflare, so no cert-manager/Ingress TLS required for these services.
- Workloads and **databases** (PostgreSQL) can run in the **same namespace**.
- An **in-cluster mailserver** is available for GlitchTip emails.
- Implied: k3s default `local-path` StorageClass unless changed; backups must handle node-local PVs.

### Deployment shape from those facts

- One namespace (e.g. `tank-game`) contains: `web` (Caddy static site), `umami`, GlitchTip (Helm), and one shared `postgres` StatefulSet with two databases/users (`umami`, `glitchtip`). No Ingress/TLS objects required; expose ClusterIP Services.
- Cloudflare Tunnel public hostnames (if `cloudflared` runs inside the cluster):
  - `game.<domain>` → `http://web.<ns>.svc.cluster.local:8080`
  - `analytics.<domain>` → `http://umami.<ns>.svc.cluster.local:3000`
  - `errors.<domain>` → GlitchTip web Service from the chart (verify name/port, often `http://glitchtip-web.<ns>.svc.cluster.local:8000`)
  - If `cloudflared` runs outside the cluster, route to Traefik/internal ingress or node reachable endpoint instead.
- Cloudflare cache bypass for HTML and API/ingest paths; cache hashed `_nuxt` assets.
- Cloudflare Access on dashboards (analytics/errors hostnames), with bypass only for Umami `/script.js` + `/api/send` and GlitchTip Sentry ingest endpoints; admin and other API paths stay behind Access. Source-map uploads can use an Access service token.
- GlitchTip env for Cloudflare Tunnel: `GLITCHTIP_DOMAIN=https://errors.<domain>`, `ALLOWED_HOSTS=errors.<domain>,<glitchtip-service>,localhost`, `CSRF_TRUSTED_ORIGINS=https://errors.<domain>`, `GLITCHTIP_CHUNK_UPLOAD_USE_RELATIVE_URL=true` if using chunked uploads, shared uploads volume across web/worker, and SMTP via existing mailserver (`EMAIL_URL`, `DEFAULT_FROM_EMAIL`).
- PostgreSQL on `local-path` is node-local: schedule `pg_dump` CronJobs for both DBs to a backup PVC plus optional off-cluster copy and document a tested restore.

## Alternatives considered

- **Plausible Community Edition:** cookieless and good, but **AGPLv3** and requires PostgreSQL + ClickHouse; heavier and copyleft server code. Plausible's tracker is MIT but the server licence is less aligned with our permissive preference.
- **Matomo:** GPLv3, PHP + MySQL/MariaDB, cookies/IP tracking defaults and more configuration; heavier than needed for one small game.
- **Self-hosted Sentry:** full-featured but a large multi-service stack (roughly 14–16 GB RAM floor and many containers); overkill for this project.
- **Bugsink:** very simple single-container Sentry-compatible tracker, but **PolyForm Shield 1.0.0** (source-available, noncompete restriction, not OSI open source) and lacks GlitchTip's broader feature set; GlitchTip is the better fit with MIT.
- **Third-party SaaS (Umami Cloud, Sentry.io, Plausible cloud):** rejected because the user wants self-hosted.

## Analytics design

- Umami tracker script is served from our own cluster (`https://analytics.<domain>/script.js`) and included only in production when `NUXT_PUBLIC_UMAMI_SCRIPT_URL` + `NUXT_PUBLIC_UMAMI_WEBSITE_ID` are set. SPA route changes are tracked automatically by Umami's tracker.
- Never use `umami.identify`, session data, session replay or Umami error capture. No third-party ad/analytics network, no cookies, no cross-site tracking.
- Allowlisted custom game events:
  - `run_started` — optional `quality`
  - `phase_reached` — `phaseId`, `phaseIndex` (optional `quality`)
  - `run_ended` — `outcome` (`win` | `run-over`), `phaseId` (optional `quality`)
  - `how_to_play_opened`, `credits_viewed`, `licences_viewed` (optional CTA events; static pageviews otherwise cover pages)
- **Never send:** callsign, avatar, score, run id, profile, localStorage content, free text, camera/photo data, email, or precise timestamps beyond Umami's request time.
- Defaults empty in dev/test/e2e; telemetry wrappers swallow errors and never block play if blocked by an ad-blocker or the analytics service is down.
- Umami deployment: app + PostgreSQL. Change default `admin`/`umami` password immediately (v3.5+ forces this); restrict the admin dashboard via ingress auth/internal access while `/script.js` and ingest remain reachable. Postgres in UTC. Add site and domain in Umami UI, copy website ID into build config.

## Error logging design

- `@sentry/vue` initialized client-side only when `NUXT_PUBLIC_GLITCHTIP_DSN` is set; DSN points to self-hosted GlitchTip. No tracing, no replay, no profiling, no user identity, no default PII, no breadcrumbs.
- `beforeSend` scrubber reduces events to an allowlist: exception/stack frames, platform, release, environment and coarse `tags.area` (e.g. `game-load`, `router`, `ui`). It removes `user`, `request`/URL/query, breadcrumbs, `extra`, `contexts` and any accidental profile/score fields. If no exception remains, drop the event.
- Caught gameplay/loading failures call `reportError(error, { area })`; the loading error overlay may show the returned event reference (`Reference: <eventId>`) plus Retry/Home.
- Source maps: release builds can emit hidden source maps; a deploy/CI step uploads them with `glitchtip-cli sourcemaps inject/upload` (MIT beta; uses `SENTRY_URL`/`GLITCHTIP_URL`, auth token, org, project, release), then deletes `.map` files before building the web image so they are never publicly served. Tokens live only in deploy secrets. If upload is skipped, errors still arrive with minified stacks.
- GlitchTip deployment: official Helm chart (`helm repo add glitchtip https://gitlab.com/api/v4/projects/16325141/packages/helm/stable`), PostgreSQL 14+ (in-cluster for small installs or external/managed recommended for production), optional Valkey omitted so Postgres handles queue/cache; configure `SECRET_KEY`, `DATABASE_URL`/email, retention (default 90 days), `ENABLE_USER_REGISTRATION=False`, uptime/logs/MCP disabled if unused; restrict dashboard with ingress auth/internal access while ingest endpoint stays reachable; back up Postgres and test restore. Source maps can use PVC or S3-compatible storage.

## Kubernetes deployment shape

- **Web:** static `.output/public` in a pinned Caddy 2.x Alpine image, non-root UID 10001, port 8080, read-only root FS with emptyDir for `/data` and `/config`; Deployment/Service/Ingress (TLS via cluster/cert-manager), readiness/liveness probes, modest resources. Wait: `/data` and `/config` are Caddy runtime paths; web root `/srv` read-only.
- **Umami:** Deployment + Service + Ingress + PostgreSQL StatefulSet/PVC (or external DB), Secrets for `DATABASE_URL` and `APP_SECRET`.
- **GlitchTip:** Helm release with PostgreSQL (in-cluster chart or external), optional PVC/S3 for sourcemaps, secrets for `SECRET_KEY`/database/email; ingress host `errors.<domain>`.
- Placeholder hostnames until a domain is chosen: `game.example.com`, `analytics.example.com`, `errors.example.com`.
- No real secrets in git. Use Kubernetes Secrets created out-of-band, or External Secrets/Sealed Secrets if the cluster has them.
- Public build config baked at image build: Umami script URL, website ID, optional domains, GlitchTip DSN, release, environment. Admin passwords, DB URLs, SMTP and source-map tokens are never in the client image/repo.
- Backups: schedule `pg_dump` CronJobs or volume snapshots for both PostgreSQL databases; document a restore drill. Pin image/chart versions; document upgrades.
- **OTel/log shipping is not required:** GlitchTip itself captures frontend exceptions; if the cluster already has Prometheus/Loki/Ingress logs, they complement but do not replace app error tracking.

## Privacy page (`/privacy`)

Explain in plain English:

- Profile (preset callsign + avatar), settings and local scores stay in browser localStorage; no account; clearing site data removes them.
- Umami: cookieless aggregate traffic + allowlisted game events; no names/avatars/scores/profile; self-hosted on the project's infrastructure.
- GlitchTip: technical error reports (message/stack/browser/release) with profile data scrubbed; no inputs/photos; self-hosted.
- No ads, no third-party analytics, no session recording; contact path.
- Do not claim "GDPR compliant" or similar certification; if the owner operates in a jurisdiction requiring consent for any analytics, add an opt-in gate before enabling the tracker.

## Open questions for the owner (updated after cluster details)

Answered: k3s + Rancher, Cloudflare Tunnel, same-namespace DBs, in-cluster mailserver.

Still needed before actual deployment (placeholders can be used while building):
1. ~~Confirm Umami + GlitchTip as the stack~~ — **confirmed 2026-12-28** (Umami via official `useHead` snippet + allowlist wrapper, GlitchTip via `@sentry/vue` client plugin, no Sentry cloud). Still confirm: is cookieless analytics without a consent banner acceptable, or should it be opt-in?
2. Public domain/hostnames for game, analytics and errors (or use placeholders until chosen).
3. Container registry (and image-pull secret if private).
4. In-cluster mailserver SMTP host/service name, port, credentials and from-address; admin email for GlitchTip alerts/invites.
5. Is one shared PostgreSQL StatefulSet with two DBs in the namespace acceptable, or should each service have its own/existing Postgres? Any PVC size preference?
6. Backup destination: same-cluster backup PVC only, or off-cluster copy too (e.g. R2/S3)? Retention expectations?
7. Cloudflare Access: who should be allowed to view Umami/GlitchTip dashboards (email list / Access policy)? Keep dashboards internal-only instead?
8. Namespace name (`tank-game` default) and whether private registry pull secrets are needed.

## Sources

- Umami install docs: https://docs.umami.is/docs/install — Node 20.19+/22, PostgreSQL ≥12.14, `DATABASE_URL`, `APP_SECRET`, Docker image, Kubernetes via HelmForge third-party chart, default admin must change password (v3.5+).
- Umami tracker functions: https://docs.umami.is/docs/tracker-functions — `umami.track`, event data limits, `identify`, error capture (v3.5+; not used by us).
- Umami tracker configuration: https://docs.umami.is/docs/tracker-configuration — `data-website-id`, `data-host-url`, `data-auto-track`, `data-domains`; SPA auto pageviews track History API/popstate.
- Umami repository/licence: https://github.com/umami-software/umami (MIT); Plausible CE AGPLv3; comparison sources listed in search notes.
- GlitchTip install docs: https://glitchtip.com/documentation/install — PostgreSQL 14+, single service or web/worker, 512 MB RAM recommended, Helm chart, optional Valkey, env vars/retention, TLS/ingress guidance.
- GlitchTip CLI docs: https://glitchtip.com/documentation/cli — source maps inject/upload, releases, auth via SENTRY_* / token; CLI described as MIT (beta) in migration writeups.
- GlitchTip vs Bugsink/Sentry summaries (third-party, Dec 2026): GlitchTip MIT; Bugsink PolyForm Shield 1.0.0; self-hosted Sentry heavy.
- npm registry 2026-12-28: `@sentry/vue` 11.29.0 MIT, `@sentry/browser` 11.29.0 MIT, `@sentry/nuxt` 11.29.0 MIT; `@sentry/cli` 4.9.0 FSL-1.1-Apache-2.0 (not required; use glitchtip-cli instead); `nuxt-umami` 3.2.1 MIT, `@nuxtjs/plausible` 5.0.0 MIT, `nuxt-matomo` 1.2.4 MIT.
- Nuxt Umami docs: https://umami.nuxt.dev/getting-started/installation and https://umami.nuxt.dev/api/usage — community module options, `umTrackEvent`, proxy/cloak mode.
- Umami official SPA guide: https://docs.umami.is/docs/guides/track-single-page-apps — Nuxt `app.head.script` snippet.
- Nuxt Plausible module: https://nuxt.com/modules/plausible / https://github.com/nuxt-modules/plausible — SSR-ready, composables, proxy.
- Nuxt Scripts registry: https://scripts.nuxt.com/scripts/umami-analytics and https://scripts.nuxt.com/scripts/plausible-analytics — optional first-party proxy/consent wrappers.
- Sentry Nuxt guide: https://docs.sentry.io/platforms/javascript/guides/nuxt — official module for full Nuxt apps; not needed for our static client-only game.
