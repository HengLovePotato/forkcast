# Database

PostgreSQL 16, accessed through [Drizzle ORM](https://orm.drizzle.team/). The schema lives in
`src/server/db/schema.ts`; SQL migrations live in `drizzle/` ([ADR 0003](adr/0003-drizzle-orm-and-sql-migrations.md)).

## Entity–relationship diagram

<!-- mermaid:erd -->

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "signs in with"
    USERS ||--o{ INGREDIENTS : "owns catalogue of"
    USERS ||--o{ RECIPES : writes
    USERS ||--o{ MEAL_ENTRIES : plans
    USERS ||--o{ PANTRY_ITEMS : stocks
    USERS ||--o{ SHOPPING_LISTS : builds
    RECIPES ||--|{ RECIPE_INGREDIENTS : "is made of"
    INGREDIENTS ||--o{ RECIPE_INGREDIENTS : "appears in"
    RECIPES ||--o{ MEAL_ENTRIES : "is cooked as"
    INGREDIENTS ||--o| PANTRY_ITEMS : "is stocked as"
    SHOPPING_LISTS ||--o{ SHOPPING_LIST_ITEMS : contains
    INGREDIENTS |o--o{ SHOPPING_LIST_ITEMS : "is bought as"

    USERS {
        uuid id PK
        text email UK "lower-case"
        text name
        text password_hash "argon2id"
        smallint household_size "1-20"
        smallint week_starts_on "0 Sun, 1 Mon"
        text time_zone "IANA"
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        text token_hash UK "SHA-256"
        timestamptz expires_at
    }
    INGREDIENTS {
        uuid id PK
        uuid user_id FK
        text name
        text name_key "unique per user"
        aisle aisle
        boolean is_staple
    }
    RECIPES {
        uuid id PK
        uuid user_id FK
        text title
        smallint servings "1-50"
        smallint prep_minutes
        smallint cook_minutes
        text_array tags
        boolean is_favorite
    }
    RECIPE_INGREDIENTS {
        uuid id PK
        uuid recipe_id FK
        uuid ingredient_id FK "deferred"
        smallint position "unique per recipe"
        numeric quantity "null = as needed"
        unit unit
        text note
    }
    MEAL_ENTRIES {
        uuid id PK
        uuid user_id FK
        uuid recipe_id FK
        date date
        meal_slot slot
        smallint servings
        meal_status status
        jsonb pantry_deductions
        timestamptz cooked_at
    }
    PANTRY_ITEMS {
        uuid id PK
        uuid user_id FK
        uuid ingredient_id FK "unique per user"
        numeric quantity ">= 0"
        unit unit
        date best_before
    }
    SHOPPING_LISTS {
        uuid id PK
        uuid user_id FK
        text name
        date start_date
        date end_date
        list_status status
        jsonb summary
    }
    SHOPPING_LIST_ITEMS {
        uuid id PK
        uuid list_id FK
        uuid ingredient_id FK "nullable"
        text name
        aisle aisle
        numeric quantity
        unit unit
        boolean checked
        item_source source
    }
```

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "signs in with"
    USERS ||--o{ INGREDIENTS : "owns catalogue of"
    USERS ||--o{ RECIPES : writes
    USERS ||--o{ MEAL_ENTRIES : plans
    USERS ||--o{ PANTRY_ITEMS : stocks
    USERS ||--o{ SHOPPING_LISTS : builds
    RECIPES ||--|{ RECIPE_INGREDIENTS : "is made of"
    INGREDIENTS ||--o{ RECIPE_INGREDIENTS : "appears in"
    RECIPES ||--o{ MEAL_ENTRIES : "is cooked as"
    INGREDIENTS ||--o| PANTRY_ITEMS : "is stocked as"
    SHOPPING_LISTS ||--o{ SHOPPING_LIST_ITEMS : contains
    INGREDIENTS |o--o{ SHOPPING_LIST_ITEMS : "is bought as"

    USERS {
        uuid id PK
        text email UK "lower-case"
        text name
        text password_hash "argon2id"
        smallint household_size "1-20"
        smallint week_starts_on "0 Sun, 1 Mon"
        text time_zone "IANA"
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        text token_hash UK "SHA-256"
        timestamptz expires_at
    }
    INGREDIENTS {
        uuid id PK
        uuid user_id FK
        text name
        text name_key "unique per user"
        aisle aisle
        boolean is_staple
    }
    RECIPES {
        uuid id PK
        uuid user_id FK
        text title
        smallint servings "1-50"
        smallint prep_minutes
        smallint cook_minutes
        text_array tags
        boolean is_favorite
    }
    RECIPE_INGREDIENTS {
        uuid id PK
        uuid recipe_id FK
        uuid ingredient_id FK "deferred"
        smallint position "unique per recipe"
        numeric quantity "null = as needed"
        unit unit
        text note
    }
    MEAL_ENTRIES {
        uuid id PK
        uuid user_id FK
        uuid recipe_id FK
        date date
        meal_slot slot
        smallint servings
        meal_status status
        jsonb pantry_deductions
        timestamptz cooked_at
    }
    PANTRY_ITEMS {
        uuid id PK
        uuid user_id FK
        uuid ingredient_id FK "unique per user"
        numeric quantity ">= 0"
        unit unit
        date best_before
    }
    SHOPPING_LISTS {
        uuid id PK
        uuid user_id FK
        text name
        date start_date
        date end_date
        list_status status
        jsonb summary
    }
    SHOPPING_LIST_ITEMS {
        uuid id PK
        uuid list_id FK
        uuid ingredient_id FK "nullable"
        text name
        aisle aisle
        numeric quantity
        unit unit
        boolean checked
        item_source source
    }
```

## Tables

| Table                 | Purpose                              | Key columns                                                                                               |
| --------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `users`               | Accounts and household settings      | `email` (lower-case, unique), `password_hash` (argon2id), `household_size`, `week_starts_on`, `time_zone` |
| `sessions`            | Signed-in browsers                   | `token_hash` (SHA-256 of the cookie, unique), `expires_at`                                                |
| `ingredients`         | Each user's ingredient catalogue     | `name`, `name_key` (lower-case, unique per user), `aisle`, `is_staple`                                    |
| `recipes`             | Recipes                              | `title`, `servings`, `prep_minutes`, `cook_minutes`, `tags text[]`, `is_favorite`                         |
| `recipe_ingredients`  | Ordered ingredient lines of a recipe | `position` (unique per recipe), `quantity numeric(12,3)` (null = "as needed"), `unit`, `note`             |
| `meal_entries`        | The plan: a recipe on a day and slot | `date`, `slot`, `servings`, `status`, `pantry_deductions jsonb`, `cooked_at`                              |
| `pantry_items`        | Stock per ingredient                 | `quantity numeric(12,3) ≥ 0`, `unit`, `best_before`; unique per (user, ingredient)                        |
| `shopping_lists`      | Lists generated from the plan        | `start_date`, `end_date`, `status`, `summary jsonb` (meal count, covered by pantry, staples skipped)      |
| `shopping_list_items` | Lines on a list                      | `name`, `aisle`, `quantity`, `unit`, `checked`, `source` (generated/manual), `recipes text[]`             |

### Enums

| Enum                   | Values                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `unit`                 | `g kg oz lb ml l tsp tbsp cup pc clove can bunch slice pinch pack`                   |
| `aisle`                | `produce bakery meat_seafood dairy_eggs pantry spices frozen drinks household other` |
| `meal_slot`            | `breakfast lunch dinner snack`                                                       |
| `meal_status`          | `planned cooked skipped`                                                             |
| `shopping_list_status` | `active completed`                                                                   |
| `shopping_item_source` | `generated manual`                                                                   |

## Constraints

- **Ownership**: every user-owned table has `user_id → users.id ON DELETE CASCADE`; deleting a
  user removes all their data in one statement.
- **Recipe lines → ingredients** (`recipe_ingredients.ingredient_id`) is `NO ACTION DEFERRABLE
INITIALLY DEFERRED`. It is checked at commit, so a user deletion can cascade through recipes
  before the user's ingredients go, while deleting an ingredient a recipe still uses is refused.
  (A plain `RESTRICT` fires immediately and broke account deletion; see migration `0001`.)
- **Recipes → meals** cascade: deleting a recipe removes its meals (the API reports how many).
- **Shopping items → ingredients** `ON DELETE SET NULL`: lists keep their text if an ingredient goes.
- **Checks**: lower-case email, household size 1–20, week start 0/1, servings 1–50, non-negative
  minutes, positive quantities on recipe and list lines, non-negative pantry stock, list
  `end_date ≥ start_date`.

## Indexes

| Index                                       | Serves                                         |
| ------------------------------------------- | ---------------------------------------------- |
| `users_email_key` (unique)                  | Sign-in lookup                                 |
| `sessions_token_hash_key` (unique)          | Session lookup on every authenticated request  |
| `sessions_user_id_idx`                      | "Sign out other devices"                       |
| `ingredients_user_name_key` (unique)        | Case-insensitive find-or-create of ingredients |
| `recipes_user_title_idx`                    | Recipe list ordered by title                   |
| `recipe_ingredients_recipe_position_key`    | Ordered lines of a recipe                      |
| `recipe_ingredients_ingredient_idx`         | "Is this ingredient used?" and the FK          |
| `meal_entries_user_date_idx`                | Week view, today, shopping-list generation     |
| `meal_entries_recipe_idx`                   | Recipe deletion and "on the plan"              |
| `pantry_items_user_ingredient_key` (unique) | Upsert by ingredient, deductions               |
| `pantry_items_best_before_idx`              | "Use it up" on the Today page                  |
| `shopping_lists_user_status_idx`            | Active list lookup                             |
| `shopping_list_items_list_idx`              | Items of a list in order                       |

## Migrations

| File                                       | What it does                                                          |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `drizzle/0000_init.sql`                    | Enums, nine tables, constraints and indexes                           |
| `drizzle/0001_ingredient_fk_no_action.sql` | Makes the recipe-line → ingredient foreign key deferrable (see above) |

Workflow:

```bash
# 1. edit src/server/db/schema.ts
npm run db:generate -- --name short_description   # writes drizzle/NNNN_short_description.sql
# 2. review the SQL (hand-edit only for things Drizzle can't express, and say so in a comment)
npm run db:migrate                                  # applies pending migrations
```

CI fails if `schema.ts` and the migrations drift apart (`drizzle-kit check` plus a `generate`
dry run). The test suite builds its database from the migrations, never from the schema.

## Seed data

`npm run db:seed` deletes and recreates only the two demo accounts. It drives the real services,
so cooked meals actually deducted stock and both shopping lists came from the plan. Dates are
relative to "today" in each demo user's time zone.
