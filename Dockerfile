# syntax=docker/dockerfile:1

# ---- deps: all dependencies, cached on the lockfile ----
FROM node:22-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- tools: source + dev dependencies, used by the one-shot `migrate` service ----
FROM deps AS tools
COPY . .
USER node
CMD ["sh", "-c", "npm run db:migrate && if [ \"${SEED_DEMO:-true}\" = \"true\" ]; then npm run db:seed; fi"]

# ---- build: Next.js standalone output ----
FROM deps AS build
COPY . .
ENV NEXT_OUTPUT=standalone
RUN npm run build

# ---- runtime: only the standalone server, static assets and public files ----
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
