# 3. Drizzle ORM with SQL migrations instead of Prisma

- Status: accepted
- Date: 2026-12-08

## Context and problem statement

The project template paired Next.js with Prisma. Prisma 7's CLI (`validate`, `generate`,
`migrate`) downloads a native schema-engine binary from `binaries.prisma.sh` on first use. The
environment this project was built and verified in blocks that host, so a Prisma-based app could
not have been generated, migrated or tested there. We need an ORM that is type-safe, works offline
after `npm ci`, and produces reviewable migrations.

## Considered options

1. Prisma 7 with driver adapters (`@prisma/adapter-pg`).
2. **Drizzle ORM** (`drizzle-orm` + `drizzle-kit`) on `node-postgres`.
3. Kysely or raw SQL with hand-written types.

## Decision outcome

Chosen option: **2**.

- Pure TypeScript: no engine binaries to download, which also keeps the Docker image small.
- The schema is TypeScript (`src/server/db/schema.ts`); `drizzle-kit generate` writes plain SQL
  files to `drizzle/` that are reviewed like code and applied by a tiny migrator
  (`src/server/db/migrate.ts`) that runs without dev dependencies.
- Supports what the domain needs: enums, check constraints, partial uniqueness per user, `jsonb`,
  arrays, `numeric` mapped to numbers, `SELECT … FOR UPDATE`.

### Consequences

- Good: CI can detect schema/migration drift with `drizzle-kit check` plus a `generate` dry run.
- Bad: a few features must be written by hand in SQL. Example: the deferrable foreign key in
  `drizzle/0001_ingredient_fk_no_action.sql` (see [DATABASE.md](../DATABASE.md#constraints)).
- Neutral: switching to Prisma later would mean introspecting the existing database; the service
  layer is the only code that touches the ORM.
