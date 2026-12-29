# Self-hosted deployment runbook (k3s / Rancher)

This directory holds the deployment assets for the static game site, self-hosted Umami analytics and self-hosted GlitchTip error tracking. **Nothing here has been applied to a live cluster**: fill the placeholders below, then deploy through Rancher or `kubectl`/`helm`.

## Target platform (owner-supplied facts)

- k3s managed through Rancher, single namespace (default `tank-game`, overlay-configurable).
- Cloudflare Tunnel provides public hostnames and edge TLS; no cert-manager, Ingress or per-service TLS objects are required.
- PostgreSQL and Valkey/Redis run in the same namespace as the web/analytics/error workloads.
- An in-cluster SMTP mailserver is available for GlitchTip email.
- PVCs use k3s default StorageClass `local-path` unless the overlay overrides it.
- Only ClusterIP Services are created by these manifests; Cloudflare Tunnel reaches them.

## Pinned versions (verified 2026-12-29)

| Component | Pinned version | Licence |
|-----------|----------------|---------|
| Web static server | `caddy:2.11.9-alpine` | Apache-2.0 |
| PostgreSQL | `postgres:17.12-alpine` | PostgreSQL Licence |
| Valkey (GlitchTip cache) | `valkey/valkey:8.0.14-alpine` | BSD-3-Clause |
| Umami | `umamisoftware/umami:3.5.1` (Docker Hub tag verified) | MIT |
| GlitchTip | wrapper chart `0.1.0` -> official chart `9.2.0`, appVersion `7.0.0`, image `glitchtip/glitchtip:7.0.0` | MIT |
| Source-map CLI (optional) | `glitchtip-cli` 0.1.0 (beta, deploy-only) or a Sentry-compatible CLI | MIT |
| App SDKs | `@sentry/vue` 11.29.0 (MIT) | already in `package.json` |

`deploy/k8s/glitchtip/values.yaml` was written against the upstream GlitchTip chart `9.2.0` values (checked from the Helm repo index and chart tarball). That chart embeds the worker in the web pod and **still requires a `REDIS_URL`** even when its bundled Valkey is off, so this repo runs a small Valkey StatefulSet in `deploy/k8s/valkey/` and points GlitchTip at it through `GLITCHTIP_REDIS_URL`.

## Placeholders to fill before rollout

1. **Domain / hostnames:** replace `example.invalid` and `<domain>` in `deploy/k8s/overlays/template/kustomization.yaml`, `patches.yaml`, `deploy/k8s/glitchtip/values.yaml` (`glitchtip.domain`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`) and your Cloudflare Tunnel config.
2. **Namespace:** default `tank-game` in the overlay; change it in the overlay and in the Secret connection-string hostnames (`postgres.<namespace>.svc.cluster.local`, `valkey.<namespace>.svc.cluster.local`).
3. **Container registry + pull secret:** update the web image in `patches.yaml` (`registry.example.invalid/tank-game/web:0.1.0`) and add an `imagePullSecret` if the registry is private.
4. **Secrets:** create `tank-game-secrets` (see `deploy/k8s/postgres/secrets.example.yaml`) with strong values for:
   - `POSTGRES_PASSWORD`, `UMAMI_DB_PASSWORD`, `GLITCHTIP_DB_PASSWORD`
   - `UMAMI_DATABASE_URL`, `UMAMI_APP_SECRET`
   - `GLITCHTIP_DATABASE_URL`, `GLITCHTIP_SECRET_KEY`, `GLITCHTIP_REDIS_URL`, `VALKEY_PASSWORD`
   - `EMAIL_URL` (full SMTP URL for the in-cluster mailserver, e.g. `smtp://user:pass@<mailserver-service>.<namespace>.svc.cluster.local:<port>`), `DEFAULT_FROM_EMAIL`, `GLITCHTIP_ADMIN_EMAIL`
5. **Admin email / first accounts:** pick the initial Umami admin password (forced change after first login in Umami 3.5+) and the GlitchTip admin user email.
6. **Cloudflare Access policy:** choose who can reach `analytics.<domain>` and `errors.<domain>` admin/API paths; public bypass only for Umami `/script.js` + `/api/send` and GlitchTip Sentry ingest routes (confirm routes on the installed chart).
7. **Backup destination (optional):** if you want off-cluster copies, provide an R2/S3 bucket or your own backup tool credentials. The in-cluster backup PVC is node-local like all `local-path` volumes.
8. **Build-time public config:** `NUXT_PUBLIC_UMAMI_SCRIPT_URL`, `NUXT_PUBLIC_UMAMI_WEBSITE_ID` (after creating the Umami website), `NUXT_PUBLIC_GLITCHTIP_DSN` (after creating the GlitchTip project), `NUXT_PUBLIC_APP_RELEASE`, `NUXT_PUBLIC_APP_ENVIRONMENT=production`, optional `NUXT_PUBLIC_UMAMI_DOMAINS`.

## Build, source maps and web image

From the repository root, with the public build-time values set (these are public values, never secrets; real tokens/DSNs stay out of the repo):

```bash
export NUXT_PUBLIC_UMAMI_SCRIPT_URL="https://analytics.<domain>"
export NUXT_PUBLIC_UMAMI_WEBSITE_ID="<umami-website-id>"
export NUXT_PUBLIC_UMAMI_DOMAINS="game.<domain>"   # optional
export NUXT_PUBLIC_GLITCHTIP_DSN="<glitchtip-project-dsn>"
export NUXT_PUBLIC_APP_RELEASE="<release-tag>"
export NUXT_PUBLIC_APP_ENVIRONMENT="production"
export NUXT_BUILD_SOURCEMAP="true"                  # optional hidden source maps for upload only

npm ci
npm run generate
```

Source-map upload (optional, recommended for readable stack traces):

```bash
# Remove maps from the public artifact no matter what upload path is chosen.
# 1) Optional upload with a Sentry-compatible CLI / glitchtip-cli (beta) using your org/project/release:
export SENTRY_URL="https://errors.<domain>"
export SENTRY_AUTH_TOKEN="<secret-upload-token>"
export SENTRY_ORG="<org-slug>"
export SENTRY_PROJECT="<project-slug>"
# e.g. sentry-cli sourcemaps inject .output/public && sentry-cli sourcemaps upload .output/public
# or the equivalent glitchtip-cli source-map upload command for your CLI version.
# 2) Then delete every map from the artifact:
find .output/public -type f -name '*.map' -delete
```

The app writes hidden maps only when `NUXT_BUILD_SOURCEMAP=true`; dev/test builds emit none. Source maps and upload tokens must never enter the image, the repository or public routes. `deploy/web/Dockerfile` also deletes any `*.map` under `/srv` as a safety net. When dependencies change, run `npm run licences:notices` and commit the regenerated `public/licenses/THIRD-PARTY-NOTICES.md`.

Build and push the web image from the repository root (after `npm run generate`):

```bash
docker build -f deploy/web/Dockerfile -t <registry>/tank-game/web:<release-tag> .
docker push <registry>/tank-game/web:<release-tag>
```

`deploy/web/Dockerfile` uses pinned `caddy:2.11.9-alpine`, copies prebuilt `.output/public` to `/srv` and `Caddyfile` to `/etc/caddy/Caddyfile`, runs as non-root UID/GID `10001`, exposes `8080`, and needs writable `/data`, `/config` (emptyDir in the Deployment) and `/tmp`. `Caddyfile` listens on `:8080`, serves `/srv`, compresses, sets security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`), gives `_nuxt/*` immutable one-year caching, short caching for HTML, and falls back to `/200.html`. Update the image tag in `deploy/k8s/overlays/template/patches.yaml`; committed manifests never use `:latest`.

## Cloudflare Tunnel routes, caching and Access

Point `cloudflared` at the in-cluster Services (if `cloudflared` runs outside the cluster, route to an internal Traefik Ingress or otherwise reachable Service instead; this repo does not create public Ingress objects):

| Public hostname | Tunnel target (in-cluster DNS) | Notes |
|-----------------|--------------------------------|-------|
| `game.<domain>` | `http://web.tank-game.svc.cluster.local:8080` | Static site; cache hashed `_nuxt/*`; bypass cache for HTML and `/play*`, `/credits`, `/licences`, `/privacy` |
| `analytics.<domain>` | `http://umami.tank-game.svc.cluster.local:3000` | Umami; bypass cache for `/api/*`; cache optionally `/script.js` |
| `errors.<domain>` | `http://glitchtip-web.tank-game.svc.cluster.local:80` (verify chart Service name/port after install) | GlitchTip chart 9.2.0 Service port is `80` -> container `8000`; bypass cache for all paths (incl. chunk-upload endpoints) |

TLS terminates at Cloudflare. Dashboard/API protection uses **Cloudflare Access**:

- `analytics.<domain>`: protect the dashboard and `/api/*` with Access except public bypass for `GET /script.js` and `POST /api/send` (Umami tracking).
- `errors.<domain>`: protect admin/UI/API paths with Access; allow unauthenticated bypass only for the Sentry ingest endpoints your chart exposes (typically `/api/<project>/envelope/`, `/api/<project>/store/`, and chunk-upload paths; verify against the installed GlitchTip routes). Source-map uploads can use a Cloudflare service token or run in-cluster.
- **Do not expose PostgreSQL or Valkey** through the tunnel or any LoadBalancer; they are ClusterIP-only.

## Secrets creation

Never commit real Secrets. Options: `kubectl -n tank-game create secret generic tank-game-secrets --from-literal=...`, Rancher UI, Sealed Secrets, or External Secrets Operator. `deploy/k8s/postgres/secrets.example.yaml` is a placeholder template only and is intentionally excluded from Kustomize resources. The Postgres init script reads `UMAMI_DB_PASSWORD` and `GLITCHTIP_DB_PASSWORD` from this Secret on first boot.

## Shared PostgreSQL, initialisation and backups

- `deploy/k8s/postgres/statefulset.yaml` runs one `postgres:17.12-alpine` StatefulSet (UTC timezone via `TZ`/`PGTZ`), a `local-path` PVC (override via overlay), ClusterIP Service `postgres:5432`, health probes and modest resources.
- `init-configmap.yaml` mounts a shell script into `/docker-entrypoint-initdb.d`; on first boot it runs SQL creating roles/databases `umami` and `glitchtip` using Secret-backed passwords (`CREATE ROLE umami`, `CREATE DATABASE umami OWNER umami`, `CREATE ROLE glitchtip`, `CREATE DATABASE glitchtip OWNER glitchtip`). The SQL is only executed when the data directory is empty; changing passwords later needs `ALTER ROLE`.
- Both apps point at separate databases in this shared Postgres through `UMAMI_DATABASE_URL` and `GLITCHTIP_DATABASE_URL`. To use an existing/external Postgres instead, skip applying the `postgres` base in the overlay and point both URLs at that server; no app code changes are needed.
- **Backups:** `backup-cronjob.yaml` runs daily at 02:15 UTC with `pg_dump -Fc` for `umami` and `glitchtip` to the separate `postgres-backup` PVC, keeping 14 daily dumps. Because `local-path` volumes are node-local, copy dumps off-cluster (R2/S3 or the owner's backup tool) for disaster recovery; document and test the copy job.
- **Restore procedure (test in a scratch database/pod before relying on it):**
  1. Create a scratch database or pod: `kubectl -n tank-game run pg-restore --rm -it --image=postgres:17.12-alpine --env=PGPASSWORD=<postgres-password> -- bash`.
  2. Copy a dump from the backup PVC (or off-cluster copy) into the pod, create a scratch DB (`createdb -h postgres -U postgres umami_restore`), restore with `pg_restore -h postgres -U postgres -d umami_restore /path/to/umami-<stamp>.dump`, and sanity-check tables/rows.
  3. Repeat for `glitchtip` if needed; only then point production at the restored database or replace the volume.
- **Data retention:** GlitchTip is configured for 90-day event retention (`GLITCHTIP_MAX_EVENT_LIFE_DAYS=90`); Umami data is kept until the operator deletes it (Umami has no automatic retention job by default).

## Umami (self-hosted analytics)

- `deploy/k8s/umami/deployment.yaml` runs the pinned `umamisoftware/umami:3.5.1` image with `DATABASE_URL` and `APP_SECRET` from `tank-game-secrets`, port `3000`, readiness probe `/api/heartbeat`, ClusterIP Service `umami:3000`, and no bundled Postgres.
- First login is the Umami default admin (`admin` / `umami`); Umami 3.5+ forces a password change immediately. Do this through Cloudflare Access before creating the website.
- In Umami create a website for `game.<domain>`, copy its website ID into the web build's `NUXT_PUBLIC_UMAMI_WEBSITE_ID`, and deploy the web image. The app code has no registration and does not use `umami.identify`, replays or custom session data; pageviews are automatic via the script tag and only the allowlisted game events (`run_started`, `phase_reached`, `run_ended`, `how_to_play_opened`, `credits_viewed`, `licences_viewed`) are sent.

## GlitchTip (self-hosted error tracking)

See `deploy/k8s/glitchtip/README.md` for chart details. Summary:

```bash
helm dependency build deploy/k8s/glitchtip
helm upgrade --install glitchtip deploy/k8s/glitchtip -n tank-game -f deploy/k8s/glitchtip/values.yaml
```

- Chart 9.2.0 / app 7.0.0; wrapper `values.yaml` sets `postgresql.enabled: false`, `valkey.enabled: false`, reads `GLITCHTIP_SECRET_KEY`, `GLITCHTIP_DATABASE_URL`, `GLITCHTIP_REDIS_URL` from `tank-game-secrets`, points REDIS_URL at the in-namespace Valkey Service, reads SMTP `EMAIL_URL`/`DEFAULT_FROM_EMAIL`, disables registration/uptime/logs/MCP, sets 90-day retention, and keeps Ingress off.
- `templates/uploads-pvc.yaml` creates `glitchtip-uploads` (1Gi `local-path`) mounted at `/code/uploads` for web/embedded worker and migration job; `GLITCHTIP_CHUNK_UPLOAD_USE_RELATIVE_URL=true`. If the chart is later split into separate workers, mount the same PVC on every component.
- Create the first admin/project through Access (`kubectl -n tank-game exec deploy/glitchtip-web -- ./manage.py createsuperuser`), copy the project DSN into `NUXT_PUBLIC_GLITCHTIP_DSN`, create a source-map upload token, and put it in your build environment/CI secret store only.

## Apply order

1. Create the namespace (`kubectl create namespace tank-game` or Rancher project/namespace) and the `tank-game-secrets` Secret (or sync it with External Secrets/Sealed Secrets).
2. Deploy Postgres + init ConfigMap + backup CronJob (`kubectl -k deploy/k8s/postgres` after overlay, or apply the overlay base): verify both databases/roles exist.
3. Deploy Valkey (`deploy/k8s/valkey` via overlay).
4. Deploy Umami (via overlay); log in through Access, change the admin password, create the website, note the website ID.
5. `helm dependency build` and install GlitchTip; create the project/DSN/API token/first admin and verify mail delivery to the in-cluster SMTP server.
6. Build the site with the public build-time env vars, optionally upload hidden source maps, delete `*.map` from `.output/public`, build/push the web image, and update the image tag in the overlay.
7. Apply the overlay through Rancher (Import YAML / `kubectl -k deploy/k8s/overlays/template` or Rancher's Kustomize/Helm app support; Rancher can also manage the Helm chart as an app). Confirm `cloudflared` tunnel hostnames, cache rules and Cloudflare Access policies.
8. Verify:
   - `kubectl kustomize deploy/k8s/overlays/template` (and `helm template glitchtip deploy/k8s/glitchtip`) renders without errors before applying.
   - Umami realtime shows a visit and one allowlisted game event (`run_started`, `phase_reached`, ...), with no callsign/avatar/score fields.
   - A test error reaches GlitchTip with a readable source-mapped stack trace.
   - Blocking analytics/error domains (ad-blocker or fake DSN) leaves gameplay completely unaffected.
   - Privacy page (`/privacy`) matches actual collection; no PII appears in network requests.
   - Backup CronJob produces dump files; run the restore procedure in a scratch database/pod.
   - Game works in a real browser on both the WebGPU path and `/play?renderer=webgl` per `docs/qa/manual-checklist.md`.

Live rollout is intentionally not performed by the implementation; it waits for the owner to fill placeholders and apply with Rancher/kubectl/Helm.
