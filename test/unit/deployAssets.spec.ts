import { expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { CREDITS } from '~/data/credits'

const root = process.cwd()
const deploy = join(root, 'deploy')

function read(rel: string): string {
  return readFileSync(join(root, rel), 'utf8')
}

function deployFiles(dir = deploy): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...deployFiles(full))
    else files.push(relative(root, full).replaceAll('\\', '/'))
  }
  return files
}

it('contains every required deployment file', () => {
  const required = [
    '.dockerignore',
    'deploy/README.md',
    'deploy/web/Dockerfile',
    'deploy/web/Caddyfile',
    'deploy/k8s/web/deployment.yaml',
    'deploy/k8s/web/service.yaml',
    'deploy/k8s/web/kustomization.yaml',
    'deploy/k8s/postgres/statefulset.yaml',
    'deploy/k8s/postgres/service.yaml',
    'deploy/k8s/postgres/init-configmap.yaml',
    'deploy/k8s/postgres/backup-cronjob.yaml',
    'deploy/k8s/postgres/secrets.example.yaml',
    'deploy/k8s/postgres/kustomization.yaml',
    'deploy/k8s/umami/deployment.yaml',
    'deploy/k8s/umami/service.yaml',
    'deploy/k8s/umami/kustomization.yaml',
    'deploy/k8s/valkey/statefulset.yaml',
    'deploy/k8s/valkey/service.yaml',
    'deploy/k8s/valkey/kustomization.yaml',
    'deploy/k8s/glitchtip/Chart.yaml',
    'deploy/k8s/glitchtip/values.yaml',
    'deploy/k8s/glitchtip/README.md',
    'deploy/k8s/glitchtip/templates/uploads-pvc.yaml',
    'deploy/k8s/overlays/template/kustomization.yaml',
    'deploy/k8s/overlays/template/patches.yaml',
  ]
  expect(required.filter((file) => !existsSync(join(root, file)))).toEqual([])
})

it('never pins latest tags or leaks CHANGE_ME placeholders outside example secrets', () => {
  const files = deployFiles()
  for (const file of files) {
    const content = read(file)
    expect(content, `${file} contains :latest`).not.toMatch(/image:\s*\S+:latest\b/)
    expect(content, `${file} contains :latest in a FROM line`).not.toMatch(/^FROM\s+\S+:latest\b/m)
    if (!file.endsWith('.example.yaml')) {
      expect(content, `${file} contains CHANGE_ME`).not.toContain('CHANGE_ME')
    }
  }
  // No public Ingress, LoadBalancer or TLS certificate objects in the deployment manifests.
  const yamlFiles = files.filter((file) => file.endsWith('.yaml'))
  for (const file of yamlFiles) {
    const content = read(file)
    expect(content, file).not.toMatch(/^kind:\s*Ingress$/m)
    expect(content, file).not.toMatch(/type:\s*LoadBalancer\b/)
    expect(content, file).not.toMatch(/cert-manager\.io|kind:\s*Certificate\b/)
  }
  const clusterIps = yamlFiles.filter((file) => !file.endsWith('secrets.example.yaml') && read(file).includes('kind: Service'))
  for (const file of clusterIps) expect(read(file)).toContain('type: ClusterIP')
})

it('builds a non-root static web image with Caddy 2.11.9 on port 8080 and safe caching/headers', () => {
  const dockerfile = read('deploy/web/Dockerfile')
  expect(dockerfile).toContain('FROM caddy:2.11.9-alpine')
  expect(dockerfile).toContain('USER 10001:10001')
  expect(dockerfile).toContain('COPY --chown=10001:10001 .output/public /srv')
  expect(dockerfile).toContain('COPY --chown=10001:10001 deploy/web/Caddyfile /etc/caddy/Caddyfile')
  expect(dockerfile).toContain("find /srv -type f -name '*.map' -delete")
  expect(dockerfile).toContain('EXPOSE 8080')
  expect(read('.dockerignore')).toContain('research')

  const caddy = read('deploy/web/Caddyfile')
  expect(caddy).toMatch(/^:8080 \{/m)
  expect(caddy).toContain('root * /srv')
  expect(caddy).toContain('encode zstd gzip')
  expect(caddy).toContain('file_server')
  expect(caddy).toContain('X-Content-Type-Options')
  expect(caddy).toContain('Referrer-Policy')
  expect(caddy).toContain('X-Frame-Options')
  expect(caddy).toContain('/_nuxt/*')
  expect(caddy).toContain('immutable')
  expect(caddy).toContain('Cache-Control "no-cache"')

  const web = read('deploy/k8s/web/deployment.yaml')
  expect(web).toContain('runAsNonRoot: true')
  expect(web).toContain('allowPrivilegeEscalation: false')
  expect(web).toContain('readOnlyRootFilesystem: true')
  expect(web).toContain('containerPort: 8080')
  expect(web).toMatch(/readinessProbe:/)
  expect(web).toMatch(/livenessProbe:/)
  expect(web).toContain('emptyDir')
  expect(read('deploy/k8s/web/service.yaml')).toContain('type: ClusterIP')
})

it('configures shared PostgreSQL with init SQL, local-path PVCs, UTC and pg_dump backups', () => {
  const statefulset = read('deploy/k8s/postgres/statefulset.yaml')
  expect(statefulset).toContain('image: postgres:17.12-alpine')
  expect(statefulset).toContain('name: TZ')
  expect(statefulset).toContain('value: UTC')
  expect(statefulset).toContain('PGTZ')
  expect(statefulset).toContain('storageClassName: local-path')
  expect(statefulset).toContain('serviceName: postgres')
  // postgres:17.12-alpine creates the postgres user as UID/GID 70 (verified in the image).
  expect(statefulset).toContain('runAsUser: 70')
  expect(statefulset).toContain('runAsGroup: 70')
  expect(statefulset).toContain('fsGroup: 70')
  expect(statefulset).not.toMatch(/runAsUser:\s*999\b/)
  expect(statefulset).toMatch(/readinessProbe:/)
  expect(statefulset).toMatch(/livenessProbe:/)
  expect(read('deploy/k8s/postgres/init-configmap.yaml')).toMatch(/CREATE DATABASE umami OWNER umami/)
  expect(read('deploy/k8s/postgres/init-configmap.yaml')).toMatch(/CREATE DATABASE glitchtip OWNER glitchtip/)
  expect(read('deploy/k8s/postgres/init-configmap.yaml')).toMatch(/CREATE ROLE umami/)
  expect(read('deploy/k8s/postgres/init-configmap.yaml')).toMatch(/CREATE ROLE glitchtip/)

  const backup = read('deploy/k8s/postgres/backup-cronjob.yaml')
  expect(backup).toContain('kind: CronJob')
  expect(backup).toContain('name: postgres-backup')
  expect(backup).toContain('kind: PersistentVolumeClaim')
  expect(backup).toContain('pg_dump -Fc -d umami')
  expect(backup).toContain('pg_dump -Fc -d glitchtip')
  expect(backup).toContain('find /backup')
  expect(backup).toContain('postgres:17.12-alpine')

  const secret = read('deploy/k8s/postgres/secrets.example.yaml')
  for (const key of ['POSTGRES_PASSWORD', 'UMAMI_DATABASE_URL', 'UMAMI_APP_SECRET', 'GLITCHTIP_DATABASE_URL', 'GLITCHTIP_SECRET_KEY', 'GLITCHTIP_REDIS_URL', 'VALKEY_PASSWORD', 'EMAIL_URL', 'DEFAULT_FROM_EMAIL', 'GLITCHTIP_ADMIN_EMAIL']) {
    expect(secret).toContain(key)
  }
  expect(read('deploy/k8s/postgres/kustomization.yaml')).not.toMatch(/^\s*-\s*secrets\.example\.yaml/m)
})

it('configures pinned Umami 3.5.1 and Valkey with ClusterIP services and secret refs', () => {
  const umami = read('deploy/k8s/umami/deployment.yaml')
  expect(umami).toContain('image: umamisoftware/umami:3.5.1')
  expect(umami).toContain('containerPort: 3000')
  expect(umami).toContain('/api/heartbeat')
  expect(umami).toContain('key: UMAMI_DATABASE_URL')
  expect(umami).toContain('key: UMAMI_APP_SECRET')
  expect(umami).toContain('name: tank-game-secrets')
  expect(read('deploy/k8s/umami/service.yaml')).toContain('type: ClusterIP')

  const valkey = read('deploy/k8s/valkey/statefulset.yaml')
  expect(valkey).toContain('image: valkey/valkey:8.0.14-alpine')
  expect(valkey).toContain('key: VALKEY_PASSWORD')
  expect(valkey).toContain('containerPort: 6379')
  expect(read('deploy/k8s/valkey/service.yaml')).toContain('type: ClusterIP')
})

it('pins the GlitchTip wrapper chart and configures shared DB/Redis, SMTP, privacy defaults and uploads', () => {
  const chart = read('deploy/k8s/glitchtip/Chart.yaml')
  expect(chart).toContain('version: 9.2.0')
  expect(chart).toContain('repository: https://gitlab.com/api/v4/projects/16325141/packages/helm/stable')
  expect(chart).toContain('appVersion: "7.0.0"')

  const values = read('deploy/k8s/glitchtip/values.yaml')
  expect(values).toContain('tag: "7.0.0"')
  expect(values).toMatch(/ingress:\s*\n\s*enabled: false/)
  expect(values).toMatch(/valkey:\s*\n\s*enabled: false/)
  expect(values).toMatch(/postgresql:\s*\n\s*enabled: false/)
  expect(values).toContain('existingSecret: tank-game-secrets')
  expect(values).toContain('existingSecretKey: GLITCHTIP_DATABASE_URL')
  expect(values).toContain('existingSecretKey: GLITCHTIP_REDIS_URL')
  expect(values).toContain('existingSecretKey: GLITCHTIP_SECRET_KEY')
  expect(values).toContain('EMAIL_URL')
  expect(values).toContain('DEFAULT_FROM_EMAIL')
  expect(values).toContain('ALLOWED_HOSTS')
  expect(values).toContain('errors.example.invalid')
  expect(values).toContain('CSRF_TRUSTED_ORIGINS')
  expect(values).toContain('ENABLE_USER_REGISTRATION')
  expect(values).toContain('GLITCHTIP_ENABLE_UPTIME')
  expect(values).toContain('GLITCHTIP_ENABLE_LOGS')
  expect(values).toContain('GLITCHTIP_ENABLE_MCP')
  expect(values).toContain('GLITCHTIP_MAX_EVENT_LIFE_DAYS')
  expect(values).toContain('GLITCHTIP_CHUNK_UPLOAD_USE_RELATIVE_URL')
  expect(values).toContain('claimName: glitchtip-uploads')
  expect(read('deploy/k8s/glitchtip/templates/uploads-pvc.yaml')).toContain('name: glitchtip-uploads')
  expect(read('deploy/k8s/glitchtip/README.md')).toContain('helm dependency build')
})

it('template overlay configures namespace, image, storage class and placeholder hostnames', () => {
  const kustomization = read('deploy/k8s/overlays/template/kustomization.yaml')
  expect(kustomization).toContain('namespace: tank-game')
  expect(kustomization).toContain('BASE_DOMAIN=example.invalid')
  expect(kustomization).toContain('GAME_HOST=game.example.invalid')
  expect(kustomization).toContain('ANALYTICS_HOST=analytics.example.invalid')
  expect(kustomization).toContain('ERRORS_HOST=errors.example.invalid')
  expect(kustomization).toContain('STORAGE_CLASS=local-path')
  expect(kustomization).toContain('../../web')
  expect(kustomization).toContain('../../postgres')
  expect(kustomization).toContain('../../umami')
  expect(kustomization).toContain('../../valkey')
  const patches = read('deploy/k8s/overlays/template/patches.yaml')
  expect(patches).toContain('image: registry.example.invalid/tank-game/web:0.1.0')
  expect(patches).toContain('storageClassName: local-path')
})

it('README covers tunnel routes, caching, Access, secrets, source-map upload, backups/restore and apply order', () => {
  const readme = read('deploy/README.md')
  for (const required of [
    'game.<domain>',
    'analytics.<domain>',
    'errors.<domain>',
    'web.tank-game.svc.cluster.local:8080',
    'umami.tank-game.svc.cluster.local:3000',
    'glitchtip-web.tank-game.svc.cluster.local',
    'Cloudflare Access',
    'cloudflared',
    'NUXT_PUBLIC_UMAMI_SCRIPT_URL',
    'NUXT_PUBLIC_UMAMI_WEBSITE_ID',
    'NUXT_PUBLIC_GLITCHTIP_DSN',
    'NUXT_BUILD_SOURCEMAP',
    'SENTRY_URL',
    'source maps',
    'tank-game-secrets',
    'Sealed Secrets',
    'External Secrets',
    'backup',
    'pg_restore',
    'Restore procedure',
    'Rancher',
    'Apply order',
    'npm run licences:notices',
    'admin',
    'umami',
    'forced',
    '90-day',
  ]) {
    expect(readme.toLowerCase(), `README missing ${required}`).toContain(required.toLowerCase())
  }
})

it('lists self-hosted services and glitchtip-cli in CREDITS', () => {
  const services = CREDITS.filter((entry) => entry.category === 'service')
  const serviceTitles = services.map((entry) => entry.title.toLowerCase())
  expect(serviceTitles).toEqual(expect.arrayContaining(['umami', 'glitchtip', 'postgresql', 'caddy', 'valkey']))
  const umami = services.find((entry) => entry.title === 'Umami')!
  expect(umami).toMatchObject({ version: '3.5.1', licence: 'MIT' })
  const glitchtip = services.find((entry) => entry.title === 'GlitchTip')!
  expect(glitchtip).toMatchObject({ version: '7.0.0', licence: 'MIT' })
  const postgres = services.find((entry) => entry.title === 'PostgreSQL')!
  expect(postgres.licence).toBe('PostgreSQL')
  const caddy = services.find((entry) => entry.title === 'Caddy')!
  expect(caddy.licence).toBe('Apache-2.0')
  const cli = CREDITS.find((entry) => entry.id === 'glitchtip-cli')!
  expect(cli).toMatchObject({ category: 'library', version: '0.1.0', licence: 'MIT', buildOnly: true })
})
