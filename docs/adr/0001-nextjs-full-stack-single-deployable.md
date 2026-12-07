# 1. Next.js App Router as one deployable for UI and REST API

- Status: accepted
- Date: 2026-12-08
- Deciders: Forkcast maintainers

## Context and problem statement

Forkcast needs server-rendered pages, interactive client widgets (servings scaler, optimistic
check-off) and a documented JSON API that scripts can call. It is a small, self-hosted app: one
household or a handful of users per instance. How should the frontend and backend be split?

## Decision drivers

- One command to run, one image to deploy, one thing to monitor.
- A real, versioned REST API (`/api/v1`) that is not tied to the UI's internals.
- Business rules in one place, usable by pages, the API and the seed script.
- Strong typing end to end without a code generator.

## Considered options

1. **Next.js 16 App Router**: Server Components for pages, Route Handlers for `/api/v1`, one process.
2. Separate SPA (Vite + React) and API server (Fastify/NestJS), two deployables.
3. Next.js with Server Actions only, no public API.

## Decision outcome

Chosen option: **1**. Pages are Server Components that call the service layer directly;
browser mutations go through the same Route Handlers that external clients use. Both sit on top
of `src/server/services` (I/O) and `src/domain` (pure rules).

### Consequences

- Good: a single container (`app`) plus PostgreSQL; `docker compose up` is the whole stack.
- Good: the API is exercised by the UI every day, so it can't rot; integration tests call the
  route handlers in-process against a real database.
- Good: zod schemas in `src/lib/schemas.ts` are shared by the browser forms, the API and the
  OpenAPI document.
- Bad: the API and UI scale together. Acceptable at this size; the service layer has no Next.js
  dependencies, so it could move behind a separate API process later.
- Neutral: Server Actions are not used, so every write is visible in the API and in `docs/openapi.yaml`.
