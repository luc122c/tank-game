# GlitchTip wrapper chart

This wrapper pins the official GlitchTip chart `9.2.0` (appVersion `7.0.0`, MIT) from
`https://gitlab.com/api/v4/projects/16325141/packages/helm/stable`. The values were checked
against the chart's upstream `values.yaml` on 2026-12-29.

## What it configures

- **Shared PostgreSQL:** `postgresql.enabled: false`; `DATABASE_URL` comes from the existing
  `tank-game-secrets` key `GLITCHTIP_DATABASE_URL` (`glitchtip.database.existingSecret/Key`).
- **Valkey/Redis:** the upstream chart's bundled Valkey is disabled (`valkey.enabled: false`).
  This GlitchTip 7.0.0 chart still requires `REDIS_URL`; it reads it from the same Secret via
  `glitchtip.valkey.existingSecret: tank-game-secrets` / `existingSecretKey: GLITCHTIP_REDIS_URL`.
  `deploy/k8s/valkey/` runs a small in-namespace Valkey StatefulSet for that URL.
- **Secret key:** `glitchtip.existingSecret: tank-game-secrets`, key `GLITCHTIP_SECRET_KEY`.
- **Mail:** `EMAIL_URL` and `DEFAULT_FROM_EMAIL` are read from `tank-game-secrets` (in-cluster
  SMTP mailserver; set the full `smtp://user:pass@<mailserver-service>.<namespace>.svc.cluster.local:<port>`
  URL in the Secret).
- **Domain/hosts:** `glitchtip.domain: https://errors.example.invalid`; `ALLOWED_HOSTS` and
  `CSRF_TRUSTED_ORIGINS` include the same placeholder host. Replace `example.invalid` with your
  real domain before install.
- **Privacy defaults:** `ENABLE_USER_REGISTRATION=False`, uptime/logs/MCP disabled,
  `GLITCHTIP_MAX_EVENT_LIFE_DAYS=90`, chunked source-map upload relative URL enabled, ingress off.
- **Uploads PVC:** `templates/uploads-pvc.yaml` creates `glitchtip-uploads` (1Gi, `local-path`);
  it is mounted at `/code/uploads` for web and migration job. The chart 9.2.0 web pod runs the
  embedded worker, so web and worker share this single volume; if you split workers later, keep
  the same PVC mounted at `/code/uploads` on both.
- **Service:** `glitchtip-web` ClusterIP, port `80` -> container port `8000` (from the pinned chart).
  No Ingress/TLS objects are created; Cloudflare Tunnel routes `errors.<domain>` to the Service.

## Install (after secrets and Postgres exist)

```bash
kubectl -n tank-game create secret generic ... # or apply your filled copy of postgres/secrets.example.yaml
helm dependency build deploy/k8s/glitchtip
helm upgrade --install glitchtip deploy/k8s/glitchtip -n tank-game -f deploy/k8s/glitchtip/values.yaml
```

After install, open the admin site through Cloudflare Access, create the first admin user/project
(for example `kubectl -n tank-game exec deploy/glitchtip-web -- ./manage.py createsuperuser`),
copy the project DSN into the web build's `NUXT_PUBLIC_GLITCHTIP_DSN`, and create an API token for
source-map uploads. Use the chart's real Service name/port when configuring the tunnel.
