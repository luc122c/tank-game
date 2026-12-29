# Self-hosted deployment runbook (k3s / Rancher)

This directory holds deployment assets for the static game site and self-hosted **Umami** analytics + error tracking. **Nothing here has been applied to a live cluster**: fill the placeholders below, then deploy through Rancher or `kubectl`/`helm`-free Kustomize.

## Target platform (owner-supplied facts)

- k3s managed through Rancher, single namespace (default `tank-game`, overlay-configurable).
- Cloudflare Tunnel provides public hostnames and edge TLS; no cert-manager, Ingress or per-service TLS objects are required.
- PostgreSQL runs in the same namespace as the web and analytics workloads.
- PVCs use k3s default StorageClass `local-path` unless the overlay overrides it.
- Only ClusterIP Services are created by these manifests; Cloudflare Tunnel reaches them.
- **No separate error-tracking service, Redis, SMTP mailserver or map-upload pipeline is required.** Umami 3.5.1 (self-hosted) handles both analytics and browser error tracking in one app and database.

## Pinned versions (verified 2026-12-29)

| Component | Pinned version | Licence |
|-----------|----------------|---------|
| Web static server | `caddy:2.11.9-alpine` | Apache-2.0 |
| PostgreSQL | `postgres:17.12-alpine` | PostgreSQL Licence |
| Umami (analytics + errors) | `umamisoftware/umami:3.5.1` (Docker Hub tag verified) | MIT |

## Placeholders to fill before rollout

1. **Domain / hostnames:** replace `example.invalid` and `<domain>` in `deploy/k8s/overlays/template/kustomization.yaml` (`BASE_DOMAIN`, `GAME_HOST`, `ANALYTICS_HOST`) and `patches.yaml`, plus your Cloudflare Tunnel config.
2. **Namespace:** default `tank-game` in the overlay; change it in the overlay and in the Secret connection-string hostname (`postgres.<namespace>.svc.cluster.local`).
3. **Container registry + pull secret:** update the web image in `patches.yaml` (`registry.example.invalid/tank-game/web:0.1.0`) and add an `imagePullSecret` if the registry is private.
4. **Secrets:** create `tank-game-secrets` (see `deploy/k8s/postgres/secrets.example.yaml`) with strong values for:
   - `POSTGRES_PASSWORD`, `UMAMI_DB_PASSWORD`
   - `UMAMI_DATABASE_URL`, `UMAMI_APP_SECRET`
5. **Umami admin password:** first login is the Umami default admin (`admin` / `umami`); Umami 3.5+ forces a password change immediately. Do this through Cloudflare Access before creating the website. Pick the website ID for the build.
6. **Cloudflare Access policy:** choose who can reach `analytics.<domain>`; public bypass only for `GET /script.js`, `POST /api/send` and the error ingest routes handled by Umami's tracker/API (the same `/api/send` endpoint). The Umami dashboard and admin API stay behind Access.
7. **Backup destination (optional):** if you want off-cluster copies, provide an R2/S3 bucket or your own backup tool credentials. The in-cluster backup PVC is node-local like all `local-path` volumes.
8. **Build-time public config:** `NUXT_PUBLIC_UMAMI_SCRIPT_URL`, `NUXT_PUBLIC_UMAMI_WEBSITE_ID` (after creating the Umami website), `NUXT_PUBLIC_APP_RELEASE`, `NUXT_PUBLIC_APP_ENVIRONMENT=production`, optional `NUXT_PUBLIC_UMAMI_DOMAINS`.

## Build and web image

From the repository root, with the public build-time values set (these are public values, never secrets):

```bash
export NUXT_PUBLIC_UMAMI_SCRIPT_URL="https://analytics.<domain>"
export NUXT_PUBLIC_UMAMI_WEBSITE_ID="<umami-website-id>"
export NUXT_PUBLIC_UMAMI_DOMAINS="game.<domain>"   # optional
export NUXT_PUBLIC_APP_RELEASE="<release-tag>"
export NUXT_PUBLIC_APP_ENVIRONMENT="production"

npm ci
npm run generate
docker build -f deploy/web/Dockerfile -t <registry>/tank-game/web:<release-tag> .
docker push <registry>/tank-game/web:<release-tag>
```

`deploy/web/Dockerfile` uses pinned `caddy:2.11.9-alpine`, copies prebuilt `.output/public` to `/srv` and `Caddyfile` to `/etc/caddy/Caddyfile`, runs as non-root UID/GID `10001`, exposes `8080`, and needs writable `/data`, `/config` (emptyDir in the Deployment) and `/tmp`. `Caddyfile` listens on `:8080`, serves `/srv`, compresses, sets security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`), gives `_nuxt/*` immutable one-year caching, short caching for HTML, falls back to `/200.html`, and strips any `*.map` files from the image. Update the image tag in `deploy/k8s/overlays/template/patches.yaml`; committed manifests never use `:latest`.

## Cloudflare Tunnel routes, caching and Access

Point `cloudflared` at the in-cluster Services:

| Public hostname | Tunnel target (in-cluster DNS) | Notes |
|-----------------|--------------------------------|-------|
| `game.<domain>` | `http://web.tank-game.svc.cluster.local:8080` | Static site; cache hashed `_nuxt/*`; bypass cache for HTML and `/play*`, `/credits`, `/licences`, `/privacy` |
| `analytics.<domain>` | `http://umami.tank-game.svc.cluster.local:3000` | Umami analytics + error tracking; bypass cache for `/api/*`; optionally cache `/script.js` |

TLS terminates at Cloudflare. Dashboard/API protection uses **Cloudflare Access**:

- `analytics.<domain>`: protect the dashboard and admin API with Access; public bypass only for Umami tracker/error ingest (`GET /script.js`, `POST /api/send`, and any additional tracker/error endpoints your installed Umami 3.5.1 exposes; verify in the browser Network panel).
- **Do not expose PostgreSQL** through the tunnel or any LoadBalancer; it is ClusterIP-only.

## Secrets creation

Never commit real Secrets. Options: `kubectl -n tank-game create secret generic tank-game-secrets --from-literal=...`, Rancher UI, Sealed Secrets, or External Secrets Operator. `deploy/k8s/postgres/secrets.example.yaml` is a placeholder template only and is intentionally excluded from Kustomize resources. The Postgres init script reads `UMAMI_DB_PASSWORD` from this Secret on first boot.

## Shared PostgreSQL, initialisation and backups

- `deploy/k8s/postgres/statefulset.yaml` runs one `postgres:17.12-alpine` StatefulSet (UTC timezone via `TZ`/`PGTZ`), a `local-path` PVC (override via overlay), ClusterIP Service `postgres:5432`, health probes and modest resources.
- `init-configmap.yaml` mounts a shell script into `/docker-entrypoint-initdb.d`; on first boot it creates the `umami` role and database using the Secret-backed password (`CREATE ROLE umami`, `CREATE DATABASE umami OWNER umami`). SQL runs only when the data directory is empty; changing the password later needs `ALTER ROLE`.
- Umami points at the database through `UMAMI_DATABASE_URL`. To use an existing external Postgres instead, remove the `postgres` base from the overlay and point `UMAMI_DATABASE_URL` at that server.
- **Backups:** `backup-cronjob.yaml` runs daily at 02:15 UTC with `pg_dump -Fc` for `umami` to the separate `postgres-backup` PVC, keeping 14 daily dumps. Because `local-path` volumes are node-local, copy dumps off-cluster (R2/S3 or the owner's backup tool) for disaster recovery.
- **Restore procedure (test in a scratch database/pod before relying on it):**
  1. Create a scratch pod: `kubectl -n tank-game run pg-restore --rm -it --image=postgres:17.12-alpine --env=PGPASSWORD=<postgres-password> -- bash`.
  2. Copy a dump from the backup PVC (or off-cluster copy) into the pod, create a scratch DB (`createdb -h postgres -U postgres umami_restore`), restore with `pg_restore -h postgres -U postgres -d umami_restore /path/to/umami-<stamp>.dump`, and sanity-check tables/rows.
  3. Only then point production at the restored database or replace the volume.
- **Data retention:** Umami data (page/event counts and error occurrences) is kept until the operator deletes it; Umami has no automatic retention job by default.

## Umami (analytics + error tracking)

- `deploy/k8s/umami/deployment.yaml` runs the pinned `umamisoftware/umami:3.5.1` image with `DATABASE_URL` and `APP_SECRET` from `tank-game-secrets`, port `3000`, readiness probe `/api/heartbeat`, ClusterIP Service `umami:3000`, and no bundled Postgres.
- In Umami create a website for `game.<domain>`, copy its website ID into the web build's `NUXT_PUBLIC_UMAMI_WEBSITE_ID`, and deploy the web image. The tracker script is injected only in production when URL + website ID are configured, with `data-errors="true"`, `data-release`/`data-environment`, and `data-before-send="umamiBeforeSend"` for the client scrubber.
- Error tracking captures uncaught exceptions/unhandled rejections automatically and caught loading errors via `umami.captureException()` with an allowlisted `area` tag (`game-load`). See the Errors page under Monitoring for grouped issues, stack traces (as reported by the browser; source maps are not uploaded), occurrences, affected visits and release/environment filters.
- Analytics remains cookieless with allowlisted game events only (`run_started`, `phase_reached`, `run_ended`, `how_to_play_opened`, `credits_viewed`, `licences_viewed`); no callsign/avatar/score/profile data is sent. Error occurrences may link to Umami's generated visit/session identifiers; our `before-send` scrubber strips URL query/hash, redacts emails/auth tokens and keeps only allowlisted technical fields.
- Dev/test builds leave the tracker unconfigured, so no analytics or error requests are made.

## Apply order

1. Create the namespace (`kubectl create namespace tank-game` or Rancher project/namespace) and the `tank-game-secrets` Secret (or sync it with External Secrets/Sealed Secrets).
2. Deploy Postgres + init ConfigMap + backup CronJob (via overlay); verify the `umami` database/role exist.
3. Deploy Umami (via overlay); log in through Access, change the admin password, create the website, note the website ID.
4. Build the site with the public build-time env vars, build/push the web image, and update the image tag in the overlay.
5. Apply the overlay through Rancher (Import YAML / `kubectl -k deploy/k8s/overlays/template`); confirm `cloudflared` tunnel hostnames, cache rules and Cloudflare Access policies.
6. Verify:
   - `kubectl kustomize deploy/k8s/overlays/template` renders without errors before applying.
   - Umami realtime shows a visit and one allowlisted game event (`run_started`, `phase_reached`, ...), with no callsign/avatar/score fields.
   - A test error reaches Umami's Errors page as a grouped issue with a sanitized stack trace and the `area` tag.
   - Blocking analytics/error endpoints (ad-blocker or empty config) leaves gameplay completely unaffected.
   - Privacy page (`/privacy`) matches actual collection; no PII appears in network requests.
   - Backup CronJob produces `umami-*.dump` files; run the restore procedure in a scratch database/pod.
   - Game works in a real browser on both the WebGPU path and `/play?renderer=webgl` per `docs/qa/manual-checklist.md`.
   - If dependencies change, run `npm run licences:notices` and commit the regenerated `public/licenses/THIRD-PARTY-NOTICES.md`.

Live rollout is intentionally not performed by the implementation; it waits for the owner to fill placeholders and apply with Rancher/kubectl/Kustomize.
