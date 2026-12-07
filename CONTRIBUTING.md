# Contributing to Forkcast

Thanks for helping! This guide covers the workflow; the [how-to guides](docs/HOW-TO.md) cover
common tasks such as schema changes and new endpoints.

## Set up

Follow the [local development quick start](README.md#local-development), including the
`forkcast_test` database. Then check everything works:

```bash
npm run lint && npm run typecheck && npm test
```

## Workflow

1. Open an issue first for anything bigger than a small fix, so we can agree on the approach.
2. Branch from `main`: `feat/recipe-import`, `fix/pantry-rounding`…
3. Keep changes focused, with tests:
   - business rules → pure functions in `src/domain/` + `tests/unit/`
   - API behaviour → `tests/integration/` (real PostgreSQL)
   - UI behaviour → `tests/components/`; whole journeys → `e2e/`
4. Schema change? Generate a migration (`npm run db:generate -- --name …`) and update
   [docs/DATABASE.md](docs/DATABASE.md).
5. API change? Update `src/server/openapi.ts`, run `npm run openapi:export`, update
   [docs/API.md](docs/API.md).
6. Significant design choice? Add an [ADR](docs/adr/README.md).
7. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md).
8. Open a pull request; CI must be green.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
feat(plan): copy last week's meals into this week
fix(shopping): keep cans separate from pieces when merging
docs(api): document the 409 INVALID_TRANSITION response
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.
Breaking changes add `!` after the type and a `BREAKING CHANGE:` footer.

## Code style

- TypeScript strict; no `any` outside tests.
- Prettier formats, ESLint must report zero warnings (`npm run format && npm run lint`).
- Services take the user id as their first argument and always filter by it.
- Throw `AppError` helpers (`notFound`, `conflict`, …) from services; never build HTTP responses there.
- UI copy is short, friendly and in British English ("favourite", "aisle").
