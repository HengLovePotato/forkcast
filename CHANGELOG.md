# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and the project
uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-08

### Added

- Weekly meal planner: days × breakfast/lunch/dinner/snack grid, per-meal servings and notes,
  week navigation, week start and time zone per user.
- Meal lifecycle `planned → cooked/skipped → planned` with pantry deduction on cooking and exact
  restoration on undo.
- Recipes with ordered ingredient lines in 16 units, "as needed" amounts, tags, favourites,
  search and a servings scaler with kitchen fractions.
- Ingredient catalogue per user with guessed aisles and staples.
- Pantry stock with best-before dates and "use it up" alerts.
- Shopping lists generated from the plan: scaled, merged per unit dimension, pantry-aware,
  staple-free, rounded up and grouped by aisle; manual items, optimistic check-off and
  "done shopping" restocking.
- Accounts with argon2id passwords, database sessions, rate-limited sign-in and password change.
- REST API under `/api/v1` with an OpenAPI 3.1 document generated from the zod schemas.
- Seeded demo accounts, Docker Compose stack, GitHub Actions CI, Dependabot.
- Unit, integration (PostgreSQL), component and Playwright end-to-end tests.
- Documentation: architecture (C4, data flow, sequence, state and deployment diagrams),
  database, API, tutorial, how-to guides and five ADRs.

### Fixed

- Deleting an account (and re-running the seed) failed because a foreign key was checked
  before the cascade through recipes finished; it is now deferred to commit.

[Unreleased]: https://github.com/YOUR-USERNAME/forkcast/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/YOUR-USERNAME/forkcast/releases/tag/v0.1.0
