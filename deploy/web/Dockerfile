# Pinned official Caddy image (latest 2.x alpine tag verified 2026-12-29: 2.11.9-alpine).
FROM caddy:2.11.9-alpine

COPY --chown=10001:10001 .output/public /srv
COPY --chown=10001:10001 deploy/web/Caddyfile /etc/caddy/Caddyfile
# Fail the build if the static site is missing, and make sure no source maps can ever be served.
RUN test -f /srv/index.html && find /srv -type f -name '*.map' -delete

EXPOSE 8080
USER 10001:10001
