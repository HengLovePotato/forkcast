# How-to guides

Short recipes for specific jobs. They assume you can already run the app ([README](../README.md#quick-start)).

- [Reset the demo accounts](#reset-the-demo-accounts)
- [Run the test suites](#run-the-test-suites)
- [Change the database schema](#change-the-database-schema)
- [Add an API endpoint](#add-an-api-endpoint)
- [Add a unit of measure](#add-a-unit-of-measure)
- [Deploy behind a reverse proxy](#deploy-behind-a-reverse-proxy)
- [Back up and restore](#back-up-and-restore)

## Reset the demo accounts

```bash
npm run db:seed                      # local
docker compose run --rm migrate      # Docker: migrations + seed
```

Only `demo@forkcast.app` and `sam@forkcast.app` are deleted and recreated. To start the Docker
stack without touching demo data, set `SEED_DEMO: 'false'` on the `migrate` service.

## Run the test suites

```bash
createdb -O forkcast forkcast_test   # once; name must contain "test"
npm run test:unit                    # pure domain + OpenAPI checks, no database
npm run test:integration             # route handlers against PostgreSQL (rebuilt from migrations)
npm run test:components              # React components in jsdom
npm test                             # all three
npm run build && npm run db:seed && npm run test:e2e   # Playwright against a production build
```

Playwright uses its bundled Chromium (`npx playwright install chromium`). To use an installed
Chrome instead, set `PW_CHROME_PATH=/path/to/chrome`. To test an already running server, set
`E2E_BASE_URL=http://localhost:3000`.

## Change the database schema

1. Edit `src/server/db/schema.ts`.
2. `npm run db:generate -- --name what_changed` and read the SQL in `drizzle/`.
3. `npm run db:migrate`, then update services, tests and [DATABASE.md](DATABASE.md).

Never edit a migration that has been released; add a new one.

## Add an API endpoint

1. Put the business rule in a service (`src/server/services/*.service.ts`), with pure parts in
   `src/domain/` and unit tests next to the others in `tests/unit/`.
2. Add a zod schema with `.meta({ id: 'SomethingInput' })` to `src/lib/schemas.ts`.
3. Create `src/app/api/v1/<path>/route.ts`:

   ```ts
   import { somethingSchema } from '@/lib/schemas';
   import { authedRoute, ok, readJson } from '@/server/http/handler';
   import * as things from '@/server/services/thing.service';

   export const POST = authedRoute(async ({ req, user }) => {
     const input = await readJson(req, somethingSchema);
     return ok({ thing: await things.create(user.id, input) }, 201);
   });
   ```

4. Describe it in `src/server/openapi.ts` (the OpenAPI unit test fails until you do) and run
   `npm run openapi:export`.
5. Add an integration test in `tests/integration/` using `ApiClient` from `tests/support/api.ts`.

## Add a unit of measure

1. Add the code to `UNIT_CODES`, `UNITS` and `UNIT_LABELS` in `src/domain/units.ts`. Choose its
   dimension: mass/volume/count convert; `other` only adds up with itself.
2. Generate a migration (the `unit` enum changes) and apply it.
3. Extend `tests/unit/units.test.ts`.

## Deploy behind a reverse proxy

1. Build and run with Docker (`docker compose up -d --build`) or `NEXT_OUTPUT=standalone npm run build`
   and run `node .next/standalone/server.js` after copying `.next/static` and `public` next to it.
2. Put a TLS-terminating proxy (Caddy, nginx, Traefik) in front and forward `Host` and
   `X-Forwarded-For`. The Origin check compares `Origin` with `X-Forwarded-Host`/`Host`, so they
   must match the public URL.
3. Keep `COOKIE_SECURE=auto` (secure when `NODE_ENV=production`) or set `true`.
4. Use a strong database password and don't publish port 5432.
5. Run one app replica, or move the rate limiter to a shared store first
   ([known limitations](ARCHITECTURE.md#known-limitations)).

Example Caddyfile:

```
forkcast.example.com {
  reverse_proxy localhost:3000
}
```

## Back up and restore

```bash
docker compose exec db pg_dump -U forkcast -Fc forkcast > forkcast.dump
docker compose exec -T db pg_restore -U forkcast -d forkcast --clean < forkcast.dump
```
