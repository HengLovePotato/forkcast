# REST API

Base URL: `/api/v1`. JSON in, JSON out. The machine-readable description is
[openapi.yaml](openapi.yaml) (OpenAPI 3.1), generated from the same zod schemas that validate
requests; a running app also serves it at `/api/v1/openapi.json`.

## Authentication

Sign in with `POST /auth/login`. The response sets an `HttpOnly` cookie `fc_session`; send it
back on every request (browsers do this automatically, `curl` needs a cookie jar). Sessions last
`SESSION_TTL_DAYS` and slide while you use the API.

```bash
curl -c jar -H 'content-type: application/json' \
  -d '{"email":"demo@forkcast.app","password":"forkcast-demo"}' \
  http://localhost:3000/api/v1/auth/login

curl -b jar 'http://localhost:3000/api/v1/meals?from=2026-12-07&to=2026-12-13'
```

Browser writes must come from the same origin (the `Origin` header is checked); tools that send
no `Origin` header, like `curl`, are fine.

## Errors

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Some fields are not valid.",
    "details": { "fieldErrors": { "servings": ["Too small: expected number to be >=1"] } }
  }
}
```

| Status | `code`               | When                                                                  |
| ------ | -------------------- | --------------------------------------------------------------------- |
| 400    | `BAD_REQUEST`        | Body is not valid JSON                                                |
| 401    | `UNAUTHENTICATED`    | No or expired session, wrong password                                 |
| 403    | `FORBIDDEN`          | Cross-site write (Origin mismatch)                                    |
| 404    | `NOT_FOUND`          | Unknown id, malformed id, or someone else's resource                  |
| 409    | `CONFLICT`           | Duplicate email or ingredient name, ingredient in use, completed list |
| 409    | `INVALID_TRANSITION` | Meal status move that the state machine doesn't allow                 |
| 422    | `VALIDATION_FAILED`  | Body or query fails validation (`details.fieldErrors`)                |
| 429    | `RATE_LIMITED`       | Too many sign-in/sign-up attempts (`Retry-After` header)              |

## Endpoints

| Method | Path                                  | Purpose                                                |
| ------ | ------------------------------------- | ------------------------------------------------------ |
| POST   | `/auth/register`                      | Create an account and sign in                          |
| POST   | `/auth/login`                         | Sign in                                                |
| POST   | `/auth/logout`                        | Sign out                                               |
| GET    | `/auth/me`                            | Current user                                           |
| PATCH  | `/auth/me`                            | Name, household size, week start, time zone            |
| POST   | `/auth/password`                      | Change password (signs out other sessions)             |
| GET    | `/recipes?q=&tag=&favorite=`          | List recipes (favourites first)                        |
| POST   | `/recipes`                            | Create a recipe with ingredient lines                  |
| GET    | `/recipes/{id}`                       | Recipe with ordered lines                              |
| PATCH  | `/recipes/{id}`                       | Update; `ingredients` replaces the whole list          |
| DELETE | `/recipes/{id}`                       | Delete, returns `{ mealsRemoved }`                     |
| GET    | `/ingredients?q=`                     | Ingredient catalogue with usage counts                 |
| PATCH  | `/ingredients/{id}`                   | Rename, change aisle, mark as staple                   |
| DELETE | `/ingredients/{id}`                   | Delete an unused ingredient                            |
| GET    | `/meals?from=&to=`                    | Meals in a date range (≤ 62 days)                      |
| POST   | `/meals`                              | Plan a meal                                            |
| GET    | `/meals/{id}`                         | One meal                                               |
| PATCH  | `/meals/{id}`                         | Move or edit                                           |
| DELETE | `/meals/{id}`                         | Remove                                                 |
| POST   | `/meals/{id}/status`                  | `{ "to": "cooked" \| "skipped" \| "planned" }`         |
| GET    | `/pantry`                             | Stock, ordered by aisle                                |
| PUT    | `/pantry`                             | Set stock of an ingredient by name                     |
| PATCH  | `/pantry/{id}`                        | Change amount, unit, best-before                       |
| DELETE | `/pantry/{id}`                        | Remove from the pantry                                 |
| GET    | `/shopping-lists`                     | Lists with progress                                    |
| POST   | `/shopping-lists`                     | Generate from the plan `{ startDate, endDate, name? }` |
| GET    | `/shopping-lists/{id}`                | List with items                                        |
| DELETE | `/shopping-lists/{id}`                | Delete                                                 |
| POST   | `/shopping-lists/{id}/items`          | Add an item by hand                                    |
| PATCH  | `/shopping-lists/{id}/items/{itemId}` | Tick off or edit                                       |
| DELETE | `/shopping-lists/{id}/items/{itemId}` | Remove an item                                         |
| POST   | `/shopping-lists/{id}/complete`       | Add ticked items to the pantry, lock the list          |
| GET    | `/openapi.json`                       | This API's OpenAPI document                            |

`GET /api/health` (outside `/v1`) answers `{ "status": "ok", "database": "ok" }` or 503.

## Examples

Create a recipe:

```bash
curl -b jar -H 'content-type: application/json' http://localhost:3000/api/v1/recipes -d '{
  "title": "Garlic noodles", "servings": 2, "tags": ["quick"],
  "ingredients": [
    { "name": "Egg noodles", "quantity": 200, "unit": "g" },
    { "name": "Garlic", "quantity": 4, "unit": "clove" },
    { "name": "Spring onions", "quantity": null, "unit": "bunch", "note": "to finish" }
  ]
}'
```

Plan it, cook it, then build next week's list:

```bash
curl -b jar -H 'content-type: application/json' http://localhost:3000/api/v1/meals \
  -d '{"recipeId":"<id>","date":"2026-12-09","slot":"dinner","servings":4}'
curl -b jar -H 'content-type: application/json' http://localhost:3000/api/v1/meals/<mealId>/status -d '{"to":"cooked"}'
curl -b jar -H 'content-type: application/json' http://localhost:3000/api/v1/shopping-lists \
  -d '{"startDate":"2026-12-14","endDate":"2026-12-20"}'
```

## Keeping the document in sync

`npm run openapi:export` rewrites `docs/openapi.yaml`. A unit test fails if a route file or HTTP
method is missing from the document, or if any `$ref` doesn't resolve, and CI checks the exported
file is up to date.
