<p align="center">
  <img src="public/logo.svg" alt="" width="72" height="72" />
</p>

<h1 align="center">Forkcast</h1>

<p align="center">
  <strong>Plan the week's meals, scale recipes to who's eating, and get one shopping list that already knows what's in your pantry.</strong>
</p>

<p align="center">
  <a href="https://github.com/YOUR-USERNAME/forkcast/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/YOUR-USERNAME/forkcast/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Drizzle ORM" src="https://img.shields.io/badge/ORM-Drizzle-C5F74F?logo=drizzle&logoColor=black" />
  <img alt="PostgreSQL 16" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" />
</p>

![Weekly plan: a row per day with breakfast, lunch, dinner and snack columns, cooked meals marked and a "Shopping list for this week" button](docs/screenshots/plan.png)

## Why

Most "what's for dinner" stress comes from three small chores: deciding what to cook, working out
how much of everything to buy for the number of people eating, and remembering what is already in
the cupboard. Recipe apps store recipes; list apps store lists. Forkcast joins them up:

- your **plan** says which recipe, which day, which meal and for how many people;
- the **shopping list** is computed from the plan — scaled, merged across recipes, minus the
  **pantry**, without the staples you always have, grouped by aisle;
- **cooking** takes ingredients out of the pantry and **shopping** puts them back in, so the next
  list is right too.

It's a small, self-hostable app for one household, with a documented REST API for anyone who
wants to script it.

## Features

- **Weekly planner** — days × meal-slot grid (stacked cards on phones), per-meal servings and
  notes, cook / skip / undo with a strict state machine, previous/next week, week start Monday
  or Sunday, everything in your own time zone.
- **Recipes** — ordered ingredient lines with 16 units (g, kg, oz, lb, ml, l, tsp, tbsp, cup,
  pieces, cloves, cans, bunches…), "as needed" amounts, notes, tags, favourites, search, a live
  **servings scaler** with kitchen fractions (1½ cups, ¾ cup).
- **Smart shopping lists** — generated for any date range (up to 31 days): scaled per meal,
  merged per ingredient and unit dimension (cups + tablespoons → ml; cloves stay cloves),
  pantry subtracted, staples skipped, rounded up to buyable amounts, grouped by aisle, with the
  recipes each item is for. Tick items off (optimistic UI), add extras, then **Done shopping**
  moves the bought amounts into the pantry.
- **Pantry** — stock per ingredient with best-before dates, "use it up" alerts on the Today page,
  automatic deduction when a meal is cooked and **exact undo** (stored deductions).
- **Ingredient catalogue** — created as you type recipes, aisle guessed from the name
  (overridable), staples flagged once.
- **Accounts** — email + password (argon2id), HttpOnly session cookie, sliding sessions, password
  change signs out other devices, rate-limited sign-in.
- **REST API** — 32 operations under `/api/v1`, validated with zod and described by a generated
  [OpenAPI 3.1 document](docs/openapi.yaml).
- **Quality** — light and dark themes, keyboard- and screen-reader-friendly controls, 404 for
  other users' data, security headers, Origin checks on writes, row locks on cook/undo.

## Screenshots

| Today                                                                                                                                                    | Recipe with servings scaler                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![Today page with today's dinner, the week's progress, the active shopping list and pantry items about to expire](docs/screenshots/today.png)            | ![Nasi lemak recipe scaled to 6 servings next to a "Plan it" form](docs/screenshots/recipe.png)          |
| **Shopping list**                                                                                                                                        | **Pantry**                                                                                               |
| ![Shopping list grouped by aisle with ticked items, the recipes each item is for and what the pantry already covers](docs/screenshots/shopping-list.png) | ![Pantry stock grouped by aisle with inline amounts and best-before badges](docs/screenshots/pantry.png) |
| **Recipes**                                                                                                                                              | **Dark mode**                                                                                            |
| ![Recipe cards with tags, times and favourites, plus tag filters](docs/screenshots/recipes.png)                                                          | ![Weekly plan in dark mode](docs/screenshots/plan-dark.png)                                              |

<p align="center">
  <img src="docs/screenshots/mobile-today.png" alt="Today page on a phone with the bottom tab bar" width="240" />
  &nbsp;
  <img src="docs/screenshots/mobile-plan.png" alt="Weekly plan on a phone as stacked day cards" width="240" />
  &nbsp;
  <img src="docs/screenshots/mobile-list.png" alt="Shopping list on a phone" width="240" />
</p>

## Tech stack

| Layer      | Choice                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| Framework  | [Next.js 16](https://nextjs.org/) App Router — Server Components for pages, Route Handlers for `/api/v1`, `proxy.ts` |
| UI         | React 19, Tailwind CSS 4 (design tokens, light/dark), no component library                                           |
| Validation | [zod 4](https://zod.dev/) schemas shared by browser forms, API and OpenAPI document                                  |
| Database   | PostgreSQL 16 via [Drizzle ORM](https://orm.drizzle.team/) + `node-postgres`; SQL migrations with drizzle-kit        |
| Auth       | Server-side sessions (SHA-256 hashed tokens) and argon2id via `@node-rs/argon2`                                      |
| Testing    | Vitest 5 (unit, API integration on PostgreSQL, jsdom component tests with Testing Library), Playwright e2e           |
| Tooling    | TypeScript strict, ESLint 10 (`eslint-config-next`), Prettier, Dependabot, GitHub Actions                            |
| Ops        | Multi-stage Dockerfile (standalone output, non-root), Docker Compose with a one-shot migrator                        |

## Architecture

Pages are Server Components that call a service layer directly; browser writes and external
clients use the same REST route handlers. Services own every query and transaction; the rules
(unit conversion, scaling, shopping-list maths, the meal state machine) are pure functions in
`src/domain`. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

<!-- mermaid:c4-container -->

```mermaid
flowchart TB
    cook["<b>Home cook</b><br/>[Person]"]
    dev["<b>Developer / script</b><br/>[Person]"]

    subgraph boundary["Forkcast [Software system]"]
        direction TB
        browser["<b>Web UI</b><br/>[React 19 client components]<br/>Forms, optimistic check-off,<br/>servings scaler"]
        next["<b>Next.js 16 server</b><br/>[Node 22, App Router]<br/>Server-rendered pages + REST API<br/>/api/v1 (route handlers)"]
        migrate["<b>Migrator / seeder</b><br/>[tsx, one-shot]<br/>Applies SQL migrations,<br/>seeds demo accounts"]
        db[("<b>Database</b><br/>[PostgreSQL 16]<br/>Users, sessions, recipes, meals,<br/>pantry, shopping lists")]
    end

    cook -- "Uses [HTTPS]" --> browser
    browser -- "Page requests + JSON fetch<br/>[HTTPS, cookie session]" --> next
    dev -- "JSON [HTTPS]" --> next
    next -- "SQL via Drizzle ORM<br/>[TCP 5432, pg pool]" --> db
    migrate -- "DDL + seed<br/>[TCP 5432]" --> db

    classDef person fill:#c2412a,stroke:#8f2e1d,color:#ffffff
    classDef container fill:#2f6f4f,stroke:#1f4a35,color:#ffffff
    classDef store fill:#3d6b8c,stroke:#2b4d66,color:#ffffff
    class cook,dev person
    class browser,next,migrate container
    class db store
    style boundary fill:#faf7f2,stroke:#8a8073,stroke-dasharray: 5 5,color:#1f2420
```

```mermaid
flowchart TB
    cook["<b>Home cook</b><br/>[Person]"]
    dev["<b>Developer / script</b><br/>[Person]"]

    subgraph boundary["Forkcast [Software system]"]
        direction TB
        browser["<b>Web UI</b><br/>[React 19 client components]<br/>Forms, optimistic check-off,<br/>servings scaler"]
        next["<b>Next.js 16 server</b><br/>[Node 22, App Router]<br/>Server-rendered pages + REST API<br/>/api/v1 (route handlers)"]
        migrate["<b>Migrator / seeder</b><br/>[tsx, one-shot]<br/>Applies SQL migrations,<br/>seeds demo accounts"]
        db[("<b>Database</b><br/>[PostgreSQL 16]<br/>Users, sessions, recipes, meals,<br/>pantry, shopping lists")]
    end

    cook -- "Uses [HTTPS]" --> browser
    browser -- "Page requests + JSON fetch<br/>[HTTPS, cookie session]" --> next
    dev -- "JSON [HTTPS]" --> next
    next -- "SQL via Drizzle ORM<br/>[TCP 5432, pg pool]" --> db
    migrate -- "DDL + seed<br/>[TCP 5432]" --> db

    classDef person fill:#c2412a,stroke:#8f2e1d,color:#ffffff
    classDef container fill:#2f6f4f,stroke:#1f4a35,color:#ffffff
    classDef store fill:#3d6b8c,stroke:#2b4d66,color:#ffffff
    class cook,dev person
    class browser,next,migrate container
    class db store
    style boundary fill:#faf7f2,stroke:#8a8073,stroke-dasharray: 5 5,color:#1f2420
```

## Quick start

### With Docker (one command)

```bash
git clone https://github.com/YOUR-USERNAME/forkcast.git
cd forkcast
docker compose up --build
```

Open <http://localhost:3000> and sign in with a [demo account](#demo-accounts). The `migrate`
service applies migrations and seeds the demo data before the app starts.

### Local development

Requirements: Node 22.12+ and PostgreSQL 16.

```bash
cp .env.example .env
createuser -P forkcast                 # password: forkcast (or change DATABASE_URL in .env)
createdb -O forkcast forkcast
createdb -O forkcast forkcast_test     # for the integration tests
npm install
npm run db:migrate
npm run db:seed
npm run dev                            # http://localhost:3000
```

Prefer Docker for the database only? `docker compose up -d db` gives you PostgreSQL on port 5432
with the same credentials (then run `createdb -h localhost -U forkcast forkcast_test`).

## Demo accounts

| Email               | Password        | What's inside                                                                                                                                     |
| ------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `demo@forkcast.app` | `forkcast-demo` | Maya (Asia/Kuala_Lumpur, cooks for 2): 12 recipes, last week cooked, this week and next planned, a stocked pantry, an active and a completed list |
| `sam@forkcast.app`  | `forkcast-demo` | Sam (Europe/London, cooks for 1): 3 recipes and a few meals planned                                                                               |

The seed runs the real services — cooked meals really took stock out of the pantry and both
lists were generated from the plan. Dates are relative to today, so re-run `npm run db:seed` any
time to refresh them.

## Configuration

| Variable            | Default                                                       | Description                                                                        |
| ------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `DATABASE_URL`      | – (required)                                                  | PostgreSQL connection string for the app, migrations and seed                      |
| `TEST_DATABASE_URL` | `postgresql://forkcast:forkcast@localhost:5432/forkcast_test` | Database rebuilt by the integration tests (its name must contain `test`)           |
| `SESSION_TTL_DAYS`  | `30`                                                          | Session lifetime; renewed when less than half is left                              |
| `COOKIE_SECURE`     | `auto`                                                        | `true`, `false` or `auto` (secure when `NODE_ENV=production`)                      |
| `AUTH_RATE_LIMIT`   | `10`                                                          | Sign-in / sign-up attempts per IP (+ email) per 15 minutes                         |
| `DB_POOL_MAX`       | `10`                                                          | Maximum PostgreSQL connections per app process                                     |
| `NEXT_OUTPUT`       | –                                                             | Set to `standalone` at build time for the self-contained server (Docker does this) |
| `SEED_DEMO`         | `true`                                                        | Docker `migrate` service: reseed the demo accounts on start                        |
| `PORT` / `HOSTNAME` | `3000` / `0.0.0.0` in Docker                                  | Listen address of the standalone server                                            |

Test-only: `PW_CHROME_PATH` (use an installed Chrome for Playwright), `E2E_BASE_URL` (test a
running server), `E2E_PORT`.

## Scripts

| Script                     | What it does                                                            |
| -------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`              | Development server with hot reload                                      |
| `npm run build` / `start`  | Production build / serve it                                             |
| `npm run lint`             | ESLint with zero warnings allowed                                       |
| `npm run format[:check]`   | Prettier write / check                                                  |
| `npm run typecheck`        | Generate Next.js route types, then `tsc --noEmit`                       |
| `npm run db:generate`      | Create a SQL migration from schema changes (drizzle-kit)                |
| `npm run db:migrate`       | Apply pending migrations                                                |
| `npm run db:seed`          | Recreate the demo accounts                                              |
| `npm run db:studio`        | Browse the database with Drizzle Studio                                 |
| `npm test`                 | Unit, integration and component tests                                   |
| `npm run test:unit`        | Domain logic and OpenAPI checks (no database)                           |
| `npm run test:integration` | API route handlers against PostgreSQL                                   |
| `npm run test:components`  | React components in jsdom                                               |
| `npm run test:e2e`         | Playwright against a production build (run `build` and `db:seed` first) |
| `npm run openapi:export`   | Regenerate `docs/openapi.yaml`                                          |

## Project structure

```
forkcast/
├── src/
│   ├── app/
│   │   ├── (auth)/              # /login, /register
│   │   ├── (app)/               # signed-in area: today, plan, recipes, pantry, lists, settings
│   │   ├── api/health/          # liveness + database check
│   │   ├── api/v1/              # REST API route handlers (+ openapi.json)
│   │   ├── globals.css          # Tailwind 4 tokens and component utilities
│   │   └── page.tsx             # landing page
│   ├── components/              # client components (meal card, forms, list view, nav…)
│   ├── domain/                  # pure rules: units, scaling, shopping, pantry, meal status, week
│   ├── lib/                     # zod schemas, browser API client, formatting
│   ├── server/
│   │   ├── auth/                # sessions, passwords, rate limiter, requireUser()
│   │   ├── db/                  # Drizzle schema, client, migrator, seed
│   │   ├── http/                # route wrapper, errors
│   │   ├── services/            # business logic + queries
│   │   └── openapi.ts           # OpenAPI document builder
│   └── proxy.ts                 # redirects signed-out visitors
├── drizzle/                     # SQL migrations
├── tests/
│   ├── unit/                    # domain + OpenAPI
│   ├── integration/             # API against PostgreSQL
│   ├── components/              # Testing Library
│   └── support/                 # test DB setup, in-process API client, mocks
├── e2e/                         # Playwright specs
├── docs/                        # architecture, database, API, ADRs, diagrams, screenshots
├── scripts/                     # OpenAPI export, diagram embedding
├── Dockerfile · docker-compose.yml
└── .github/                     # CI, Dependabot, issue and PR templates
```

## Testing

```bash
npm test               # unit + integration + component
npm run test:e2e       # after npm run build && npm run db:seed
```

- **Unit** (`tests/unit`): unit conversion and formatting, scaling, aisle guessing, week maths,
  the meal state machine, pantry deductions, the shopping-list algorithm, and a check that the
  OpenAPI document covers every route.
- **Integration** (`tests/integration`): every API route called in-process against a real
  PostgreSQL database built from the migrations — auth and sessions, rate limiting, Origin checks,
  validation, ownership (404 for other users), cook/undo stock arithmetic, concurrent cooking,
  list generation and completion, and database constraints.
- **Component** (`tests/components`): meal card actions, shopping-list optimistic ticks and
  completion, sign-in/registration validation, the recipe editor and the servings scaler.
- **End-to-end** (`e2e`): registers a new cook, creates and scales a recipe, plans it, cooks and
  undoes it against the pantry, builds and completes a shopping list, and navigates the demo
  account on desktop and a phone viewport, failing on any console error.

CI runs all of the above plus lint, formatting, type checks, a migration drift check and both
Docker image builds.

## Deployment

The `Dockerfile` builds a standalone Next.js server (`node server.js`, non-root, with a health
check) and a `tools` image for migrations. Any container host with PostgreSQL 16 works: run the
`tools` image once per release (`npm run db:migrate`, with `SEED_DEMO=false`), then the runtime
image with `DATABASE_URL` set, behind HTTPS. Details and a Caddy example:
[How-to: deploy behind a reverse proxy](docs/HOW-TO.md#deploy-behind-a-reverse-proxy).

The Docker images could not be built in the environment this release was prepared in (Docker Hub
was unreachable there); the standalone server they run was verified directly, and CI builds both
images on every push.

## Roadmap

- Share a household between several accounts (plan and shop together).
- Per-ingredient densities so cups and grams can be combined.
- Recipe import from a URL (schema.org `Recipe`).
- Leftovers: cook once, eat twice.
- Offline-capable shopping list (PWA).
- Nutrition summary per day and week.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and the
[code of conduct](CODE_OF_CONDUCT.md). Security issues: please follow [SECURITY.md](SECURITY.md).
Documentation lives in [docs/](docs/README.md).

## License

[MIT](LICENSE)
