# syntax=docker/dockerfile:1
# Panoptes Resort OS — dedicated background worker image (Wave-19 Sprint 03, P0-5).
# Build from the repository root:
#   docker build -f deploy/worker/Dockerfile -t ghcr.io/panoptesh/panoptes-hotel-worker:latest .
#
# Runtime contract: DATABASE_URL must connect as the least-privileged `app_user` role (FORCE RLS);
# PANOPTESH_CREDENTIAL_ENCRYPTION_KEY is required to decrypt integration credentials.

FROM node:22-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm -r build

FROM node:22-slim AS runtime
ENV NODE_ENV=production
RUN groupadd --gid 10001 panoptesh && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin panoptesh
WORKDIR /app
COPY --from=build --chown=10001:10001 /app /app
USER 10001:10001
CMD ["node", "scripts/run-background-worker.mjs"]
