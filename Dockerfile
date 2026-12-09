# syntax=docker/dockerfile:1

# Pinned to an exact LTS patch: a floating 24-alpine tag turns every deploy
# into an implicit runtime upgrade. Bump this deliberately, in its own change,
# with a deploy verification — never through an automated tag bump.
FROM node:24.22.3-alpine AS base
# Pull the patched Alpine packages (zlib, busybox, …) instead of waiting for a
# new base tag: the image scanner reports the system packages of the image, and
# `apk upgrade` is what actually moves them.
RUN apk upgrade --no-cache && apk add --no-cache libc6-compat curl
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
# Declared here so the image builds from a clean checkout (CI, docker build) as
# well as through Coolify, which injects these names as build args itself.
# Declaring them is inert: with no value passed, the build behaves as before.
ARG DATABASE_URL
ARG AUDIT_HASH_SECRET
# Optional source-map upload to GlitchTip. Left empty, the build is unchanged
# and no upload is attempted. Never declare these as ENV in the runner stage.
ARG SENTRY_AUTH_TOKEN
ARG SENTRY_ORG
ARG SENTRY_PROJECT
ARG SENTRY_URL
ARG SENTRY_RELEASE
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# npm (and corepack) are only needed to install and build. Removing them from the
# runtime image also removes their bundled dependency tree — undici,
# brace-expansion, glob, minimatch, ip-address, postcss-selector-parser — which
# the image scanner reports as application vulnerabilities even though the app
# never loads them. `node server.js` needs neither.
RUN rm -rf /usr/local/lib/node_modules/npm \
           /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm \
           /usr/local/bin/npx \
           /usr/local/bin/corepack

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Migrations run once at startup (advisory-locked), not on the request path; the
# SQL files must ship with the app.
COPY --from=builder --chown=nextjs:nodejs /app/drizzle ./drizzle
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -q -O- http://127.0.0.1:3000/api/health >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
