# Architecture

This document explains how Forkcast is put together and why. It follows the
[C4 model](https://c4model.com/) from the outside in, then walks through the main flows.
Decisions are recorded in [ADRs](adr/README.md).

## Goals and constraints

- **Useful for one household from day one**: plan a week, scale recipes, shop once.
- **Correct arithmetic over cleverness**: unit conversions only where they are exact, amounts to
  buy always rounded up, cooking and undo that never drift ([ADR 0005](adr/0005-dimension-aware-quantities-and-exact-undo.md)).
- **One deployable** with a public, documented REST API ([ADR 0001](adr/0001-nextjs-full-stack-single-deployable.md)).
- **Private by default**: every query is scoped to the signed-in user; other users' ids answer 404.
- Runs anywhere Docker or Node 22 + PostgreSQL 16 run; no external services.

## C4 level 1 — system context

<!-- mermaid:c4-context -->

```mermaid
flowchart TB
    cook["<b>Home cook</b><br/>[Person]<br/>Plans the week's meals,<br/>shops and cooks for a household"]
    dev["<b>Developer / script</b><br/>[Person]<br/>Automates planning<br/>through the REST API"]
    forkcast["<b>Forkcast</b><br/>[Software system]<br/>Recipes, weekly meal plan, pantry stock<br/>and shopping lists generated from the plan"]

    cook -- "Uses<br/>[HTTPS, browser]" --> forkcast
    dev -- "Calls /api/v1<br/>[HTTPS, JSON]" --> forkcast

    classDef person fill:#c2412a,stroke:#8f2e1d,color:#ffffff
    classDef system fill:#2f6f4f,stroke:#1f4a35,color:#ffffff
    class cook,dev person
    class forkcast system
```

```mermaid
flowchart TB
    cook["<b>Home cook</b><br/>[Person]<br/>Plans the week's meals,<br/>shops and cooks for a household"]
    dev["<b>Developer / script</b><br/>[Person]<br/>Automates planning<br/>through the REST API"]
    forkcast["<b>Forkcast</b><br/>[Software system]<br/>Recipes, weekly meal plan, pantry stock<br/>and shopping lists generated from the plan"]

    cook -- "Uses<br/>[HTTPS, browser]" --> forkcast
    dev -- "Calls /api/v1<br/>[HTTPS, JSON]" --> forkcast

    classDef person fill:#c2412a,stroke:#8f2e1d,color:#ffffff
    classDef system fill:#2f6f4f,stroke:#1f4a35,color:#ffffff
    class cook,dev person
    class forkcast system
```

## C4 level 2 — containers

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

| Container         | Technology                                 | Responsibility                                            |
| ----------------- | ------------------------------------------ | --------------------------------------------------------- |
| Web UI            | React 19 client components, Tailwind CSS 4 | Forms, optimistic check-off, servings scaler, navigation  |
| Next.js server    | Next.js 16 App Router on Node 22           | Server-rendered pages and the REST API under `/api/v1`    |
| Migrator / seeder | `tsx` scripts (`db:migrate`, `db:seed`)    | Applies SQL migrations, (re)creates the demo accounts     |
| Database          | PostgreSQL 16                              | All state: users, sessions, recipes, meals, pantry, lists |

## C4 level 3 — components of the Next.js server

<!-- mermaid:c4-component -->

```mermaid
---
config:
  layout: elk
---
flowchart TB
    browser["Web UI<br/>[client components]"]

    subgraph server["Next.js server [container]"]
        direction TB
        proxy["<b>proxy.ts</b><br/>Optimistic redirect<br/>when no session cookie"]
        pages["<b>Pages</b><br/>[Server Components]<br/>today · plan · recipes · pantry<br/>lists · settings"]
        routes["<b>Route handlers</b><br/>/api/v1/**<br/>authedRoute / publicRoute wrapper:<br/>Origin check, zod, error mapping"]
        auth["<b>Auth</b><br/>sessions · argon2id · rate limiter<br/>requireUser()"]
        services["<b>Services</b><br/>recipe · ingredient · meal · pantry<br/>shopping · dashboard · auth"]
        domain["<b>Domain</b> [pure TS]<br/>units · scaling · shopping plan<br/>pantry deductions · meal status · week"]
        schemas["<b>Schemas</b> [zod]<br/>shared with the browser<br/>and the OpenAPI document"]
        dbc["<b>DB client</b><br/>Drizzle + pg Pool"]
    end
    db[("PostgreSQL 16")]

    browser -- "page request" --> proxy
    proxy --> pages
    browser -- "fetch JSON" --> routes
    pages --> auth
    routes --> auth
    pages --> services
    routes --> schemas
    routes --> services
    services --> domain
    services --> dbc
    dbc -- "SQL" --> db

    classDef comp fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    classDef ext fill:#f3eee6,stroke:#8a8073,color:#1f2420
    class proxy,pages,routes,auth,services,domain,schemas,dbc comp
    class browser,db ext
    style server fill:#ffffff,stroke:#8a8073,stroke-dasharray: 5 5
```

```mermaid
---
config:
  layout: elk
---
flowchart TB
    browser["Web UI<br/>[client components]"]

    subgraph server["Next.js server [container]"]
        direction TB
        proxy["<b>proxy.ts</b><br/>Optimistic redirect<br/>when no session cookie"]
        pages["<b>Pages</b><br/>[Server Components]<br/>today · plan · recipes · pantry<br/>lists · settings"]
        routes["<b>Route handlers</b><br/>/api/v1/**<br/>authedRoute / publicRoute wrapper:<br/>Origin check, zod, error mapping"]
        auth["<b>Auth</b><br/>sessions · argon2id · rate limiter<br/>requireUser()"]
        services["<b>Services</b><br/>recipe · ingredient · meal · pantry<br/>shopping · dashboard · auth"]
        domain["<b>Domain</b> [pure TS]<br/>units · scaling · shopping plan<br/>pantry deductions · meal status · week"]
        schemas["<b>Schemas</b> [zod]<br/>shared with the browser<br/>and the OpenAPI document"]
        dbc["<b>DB client</b><br/>Drizzle + pg Pool"]
    end
    db[("PostgreSQL 16")]

    browser -- "page request" --> proxy
    proxy --> pages
    browser -- "fetch JSON" --> routes
    pages --> auth
    routes --> auth
    pages --> services
    routes --> schemas
    routes --> services
    services --> domain
    services --> dbc
    dbc -- "SQL" --> db

    classDef comp fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    classDef ext fill:#f3eee6,stroke:#8a8073,color:#1f2420
    class proxy,pages,routes,auth,services,domain,schemas,dbc comp
    class browser,db ext
    style server fill:#ffffff,stroke:#8a8073,stroke-dasharray: 5 5
```

| Layer          | Path                         | Notes                                                                                          |
| -------------- | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Proxy          | `src/proxy.ts`               | Next.js 16's replacement for middleware. Redirects signed-out visitors (cookie presence only). |
| Pages          | `src/app/(app)/**/page.tsx`  | Server Components. Call `requireUser()` and services directly.                                 |
| Route handlers | `src/app/api/v1/**/route.ts` | Thin: parse with zod, call one service function, return JSON.                                  |
| HTTP helpers   | `src/server/http/`           | `authedRoute`/`publicRoute` wrappers, `AppError` → JSON error mapping, `parseId`.              |
| Auth           | `src/server/auth/`           | Session lookup, argon2id, token hashing, rate limiter, `requireUser()`.                        |
| Services       | `src/server/services/`       | All database access and transactions. No Next.js imports except `server-only`.                 |
| Domain         | `src/domain/`                | Pure functions: units, scaling, shopping plan, pantry deductions, status machine, dates.       |
| Schemas        | `src/lib/schemas.ts`         | zod request schemas shared with the browser and the OpenAPI document.                          |
| DB             | `src/server/db/`             | Drizzle schema, lazy `pg` pool, migrator, seed.                                                |

## Frontend structure

- `src/app/page.tsx` — public landing page; `(auth)` — sign-in and registration; `(app)` — the
  signed-in area with a shared layout (`AppNav`, `loading.tsx`, `error.tsx`).
- Pages fetch on the server; interactive pieces are small client components in `src/components/`
  (`MealCard`, `AddMealPopover`, `RecipeForm`, `RecipeScaler`, `PantryManager`, `ShoppingListView`…).
- Client components call the API through `src/lib/api-client.ts` and then `router.refresh()` so
  the server re-renders with fresh data. The shopping list uses `useOptimistic` for instant ticks.
- Styling: Tailwind CSS 4 with design tokens in `src/app/globals.css` (light and dark via
  `prefers-color-scheme`); reusable classes (`card`, `btn-primary`, `input`…) are `@utility` rules.
- Layout adapts from a phone tab bar to a desktop top bar; the weekly plan is a days × meal-slots
  grid on wide screens and a stack of day cards on phones.

## Key flows

### Sign-in

<!-- mermaid:sequence-auth -->

```mermaid
sequenceDiagram
    autonumber
    actor U as Cook
    participant B as Browser
    participant P as proxy.ts
    participant R as POST /api/v1/auth/login
    participant L as Rate limiter
    participant A as auth.service
    participant DB as PostgreSQL

    U->>B: open /plan
    B->>P: GET /plan (no fc_session cookie)
    P-->>B: 307 → /login?next=/plan
    U->>B: email + password
    B->>B: validate with loginSchema (zod)
    B->>R: { email, password }
    R->>R: Origin == Host? zod parse
    R->>L: hit(login:ip:email)
    alt more than AUTH_RATE_LIMIT attempts in 15 min
        L-->>R: retry after N s
        R-->>B: 429 RATE_LIMITED + Retry-After
    else allowed
        R->>A: login(email, password)
        A->>DB: SELECT user BY email
        A->>A: argon2id verify (dummy hash if unknown email)
        alt wrong password
            A-->>R: AppError 401
            R-->>B: 401 "Email or password is incorrect."
        else ok
            A->>A: token = 32 random bytes
            A->>DB: INSERT session (sha256(token), expires_at)
            A-->>R: user + token
            R-->>B: 200 { user } + Set-Cookie fc_session (HttpOnly, SameSite=Lax)
            B->>B: router.replace(next)
        end
    end
    Note over B,DB: Later requests send the cookie. authedRoute looks up sha256(token),<br/>rejects expired sessions and re-issues the cookie when < half the TTL is left.
```

```mermaid
sequenceDiagram
    autonumber
    actor U as Cook
    participant B as Browser
    participant P as proxy.ts
    participant R as POST /api/v1/auth/login
    participant L as Rate limiter
    participant A as auth.service
    participant DB as PostgreSQL

    U->>B: open /plan
    B->>P: GET /plan (no fc_session cookie)
    P-->>B: 307 → /login?next=/plan
    U->>B: email + password
    B->>B: validate with loginSchema (zod)
    B->>R: { email, password }
    R->>R: Origin == Host? zod parse
    R->>L: hit(login:ip:email)
    alt more than AUTH_RATE_LIMIT attempts in 15 min
        L-->>R: retry after N s
        R-->>B: 429 RATE_LIMITED + Retry-After
    else allowed
        R->>A: login(email, password)
        A->>DB: SELECT user BY email
        A->>A: argon2id verify (dummy hash if unknown email)
        alt wrong password
            A-->>R: AppError 401
            R-->>B: 401 "Email or password is incorrect."
        else ok
            A->>A: token = 32 random bytes
            A->>DB: INSERT session (sha256(token), expires_at)
            A-->>R: user + token
            R-->>B: 200 { user } + Set-Cookie fc_session (HttpOnly, SameSite=Lax)
            B->>B: router.replace(next)
        end
    end
    Note over B,DB: Later requests send the cookie. authedRoute looks up sha256(token),<br/>rejects expired sessions and re-issues the cookie when < half the TTL is left.
```

### Generating and using a shopping list (core flow)

<!-- mermaid:sequence-shopping-list -->

```mermaid
sequenceDiagram
    autonumber
    actor U as Cook
    participant B as Browser
    participant R as POST /api/v1/shopping-lists
    participant S as shopping.service
    participant D as domain/shopping.ts
    participant DB as PostgreSQL

    U->>B: "Shopping list for this week"
    B->>R: { startDate, endDate }
    R->>R: authedRoute: session, Origin, listCreateSchema
    R->>S: generateList(userId, range)
    S->>DB: BEGIN
    S->>DB: planned meals in range ⨝ recipes
    S->>DB: recipe lines ⨝ ingredients (aisle, staple)
    S->>S: scale each line: qty × meal.servings ÷ recipe.servings
    S->>DB: pantry rows for those ingredients
    S->>D: buildShoppingPlan(needs, pantry)
    D->>D: skip staples
    D->>D: group per ingredient + unit dimension, sum (convert when units differ)
    D->>D: subtract compatible pantry stock
    D->>D: round up to buyable amounts, sort by aisle
    D-->>S: items, coveredByPantry, staplesSkipped
    S->>DB: INSERT shopping_list (+ summary) and items
    S->>DB: COMMIT
    S-->>R: list with items
    R-->>B: 201 { list }
    B->>B: router.push(/lists/:id)
    U->>B: tick items (optimistic)
    B->>R: PATCH …/items/:itemId { checked: true }
    U->>B: "Done shopping"
    B->>R: POST …/complete
    R->>S: completeList → add checked amounts to pantry, lock list
    R-->>B: { restocked, notRestocked }
```

```mermaid
sequenceDiagram
    autonumber
    actor U as Cook
    participant B as Browser
    participant R as POST /api/v1/shopping-lists
    participant S as shopping.service
    participant D as domain/shopping.ts
    participant DB as PostgreSQL

    U->>B: "Shopping list for this week"
    B->>R: { startDate, endDate }
    R->>R: authedRoute: session, Origin, listCreateSchema
    R->>S: generateList(userId, range)
    S->>DB: BEGIN
    S->>DB: planned meals in range ⨝ recipes
    S->>DB: recipe lines ⨝ ingredients (aisle, staple)
    S->>S: scale each line: qty × meal.servings ÷ recipe.servings
    S->>DB: pantry rows for those ingredients
    S->>D: buildShoppingPlan(needs, pantry)
    D->>D: skip staples
    D->>D: group per ingredient + unit dimension, sum (convert when units differ)
    D->>D: subtract compatible pantry stock
    D->>D: round up to buyable amounts, sort by aisle
    D-->>S: items, coveredByPantry, staplesSkipped
    S->>DB: INSERT shopping_list (+ summary) and items
    S->>DB: COMMIT
    S-->>R: list with items
    R-->>B: 201 { list }
    B->>B: router.push(/lists/:id)
    U->>B: tick items (optimistic)
    B->>R: PATCH …/items/:itemId { checked: true }
    U->>B: "Done shopping"
    B->>R: POST …/complete
    R->>S: completeList → add checked amounts to pantry, lock list
    R-->>B: { restocked, notRestocked }
```

How `buildShoppingPlan` (in `src/domain/shopping.ts`) decides what to buy:

1. Every **planned** meal in the range contributes its recipe lines scaled by
   `meal.servings ÷ recipe.servings`. Cooked and skipped meals are ignored.
2. **Staples** (ingredients flagged in the catalogue, e.g. salt and oil) are left off but listed.
3. Lines are grouped per ingredient **and unit dimension**. Same unit → summed as is ("3 cups");
   mixed units → summed in the base unit (g, ml, pc).
4. Pantry stock in a compatible unit is subtracted; fully covered ingredients move to
   "Already in your pantry". One pantry row can cover several groups of the same ingredient.
5. "As needed" lines appear only when no measured line or stock covers the ingredient.
6. Amounts are rounded up to buyable sizes and sorted by store aisle, then name.

### Cooking a meal

<!-- mermaid:sequence-cook-meal -->

```mermaid
sequenceDiagram
    autonumber
    actor U as Cook
    participant B as MealCard
    participant R as POST /api/v1/meals/:id/status
    participant M as meal.service
    participant DB as PostgreSQL

    U->>B: click "Cooked"
    B->>R: { to: "cooked" }
    R->>M: transitionMeal(userId, id, "cooked")
    M->>DB: BEGIN
    M->>DB: SELECT meal … FOR UPDATE
    M->>M: canTransition(planned → cooked)?
    M->>DB: recipe + lines, pantry rows FOR UPDATE
    M->>M: planPantryDeductions(scaled lines, stock)
    M->>DB: UPDATE pantry_items SET quantity = greatest(q − d, 0)
    M->>DB: UPDATE meal SET status=cooked, pantry_deductions=[…]
    M->>DB: COMMIT
    R-->>B: 200 { meal }
    B->>B: router.refresh()
    Note over U,DB: "Undo cooked" (cooked → planned) adds each stored deduction back,<br/>recreating a pantry row if it was deleted meanwhile.
```

```mermaid
sequenceDiagram
    autonumber
    actor U as Cook
    participant B as MealCard
    participant R as POST /api/v1/meals/:id/status
    participant M as meal.service
    participant DB as PostgreSQL

    U->>B: click "Cooked"
    B->>R: { to: "cooked" }
    R->>M: transitionMeal(userId, id, "cooked")
    M->>DB: BEGIN
    M->>DB: SELECT meal … FOR UPDATE
    M->>M: canTransition(planned → cooked)?
    M->>DB: recipe + lines, pantry rows FOR UPDATE
    M->>M: planPantryDeductions(scaled lines, stock)
    M->>DB: UPDATE pantry_items SET quantity = greatest(q − d, 0)
    M->>DB: UPDATE meal SET status=cooked, pantry_deductions=[…]
    M->>DB: COMMIT
    R-->>B: 200 { meal }
    B->>B: router.refresh()
    Note over U,DB: "Undo cooked" (cooked → planned) adds each stored deduction back,<br/>recreating a pantry row if it was deleted meanwhile.
```

## State machines

<!-- mermaid:state-meal -->

```mermaid
stateDiagram-v2
    direction LR
    [*] --> planned: POST /meals
    planned --> cooked: cook (takes stock)
    cooked --> planned: undo (puts stock back)
    planned --> skipped: skip
    skipped --> planned: restore
    planned --> [*]: delete
    skipped --> [*]: delete
    cooked --> [*]: delete

    note right of cooked
        Cooking stores exactly what it took
        from the pantry, so undo is exact.
        Servings are locked while cooked.
    end note
    note left of planned
        Only planned meals feed shopping lists.
        Other moves answer 409 INVALID_TRANSITION.
    end note
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> planned: POST /meals
    planned --> cooked: cook (takes stock)
    cooked --> planned: undo (puts stock back)
    planned --> skipped: skip
    skipped --> planned: restore
    planned --> [*]: delete
    skipped --> [*]: delete
    cooked --> [*]: delete

    note right of cooked
        Cooking stores exactly what it took
        from the pantry, so undo is exact.
        Servings are locked while cooked.
    end note
    note left of planned
        Only planned meals feed shopping lists.
        Other moves answer 409 INVALID_TRANSITION.
    end note
```

<!-- mermaid:state-shopping-list -->

```mermaid
stateDiagram-v2
    direction LR
    [*] --> active: generate from plan
    active --> active: tick / untick, add, edit, remove items
    active --> completed: done shopping<br/>checked items → pantry
    completed --> [*]: delete
    active --> [*]: delete
    note right of completed: read-only (409 on changes)
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> active: generate from plan
    active --> active: tick / untick, add, edit, remove items
    active --> completed: done shopping<br/>checked items → pantry
    completed --> [*]: delete
    active --> [*]: delete
    note right of completed: read-only (409 on changes)
```

## Data flow

Level 0 (context):

<!-- mermaid:dfd-level0 -->

```mermaid
flowchart LR
    cook(["Home cook<br/>(browser)"])
    client(["API client<br/>(script, curl)"])
    system(("0<br/>Forkcast"))
    cook -- "recipes, meal plans,<br/>pantry stock, ticks" --> system
    system -- "weekly plan, scaled recipes,<br/>shopping lists, expiry alerts" --> cook
    client -- "JSON requests +<br/>session cookie" --> system
    system -- "JSON responses,<br/>OpenAPI document" --> client

    classDef ext fill:#fbe6df,stroke:#c2412a,color:#1f2420
    classDef proc fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    class cook,client ext
    class system proc
```

```mermaid
flowchart LR
    cook(["Home cook<br/>(browser)"])
    client(["API client<br/>(script, curl)"])
    system(("0<br/>Forkcast"))
    cook -- "recipes, meal plans,<br/>pantry stock, ticks" --> system
    system -- "weekly plan, scaled recipes,<br/>shopping lists, expiry alerts" --> cook
    client -- "JSON requests +<br/>session cookie" --> system
    system -- "JSON responses,<br/>OpenAPI document" --> client

    classDef ext fill:#fbe6df,stroke:#c2412a,color:#1f2420
    classDef proc fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    class cook,client ext
    class system proc
```

Level 1 (processes and data stores):

<!-- mermaid:dfd-level1 -->

```mermaid
---
config:
  layout: elk
---
flowchart TB
    cookIn(["Home cook"])

    p1(("1 Authenticate"))
    p2(("2 Manage<br/>recipes"))
    p3(("3 Plan<br/>meals"))
    p4(("4 Cook / skip<br/>/ undo"))
    p5(("5 Manage<br/>pantry"))
    p6(("6 Generate<br/>shopping list"))
    p7(("7 Shop &amp;<br/>restock"))

    d1[("D1 users, sessions")]
    d2[("D2 recipes,<br/>recipe_ingredients")]
    d3[("D3 ingredients")]
    d4[("D4 meal_entries")]
    d5[("D5 pantry_items")]
    d6[("D6 shopping_lists,<br/>items")]

    cookOut(["Home cook*"])

    cookIn -- "email, password" --> p1
    cookIn -- "recipe + lines" --> p2
    cookIn -- "day, slot, servings" --> p3
    cookIn -- "cooked / skipped" --> p4
    cookIn -- "stock, best-before" --> p5
    cookIn -- "date range" --> p6
    cookIn -- "ticks, done" --> p7

    p1 <-- "hashes" --> d1
    p2 -- "recipe rows" --> d2
    p2 -- "new names, aisle" --> d3
    p3 -- "planned meal" --> d4
    p4 <-- "status, deductions" --> d4
    p4 <-- "deduct / restore" --> d5
    p5 <-- "stock" --> d5
    d4 -- "planned meals" --> p6
    d2 -- "lines to scale" --> p6
    d5 -- "stock" --> p6
    p6 -- "list + summary" --> d6
    p7 <-- "items" --> d6
    p7 -- "bought amounts" --> d5

    p1 -- "session cookie" --> cookOut
    p6 -- "aisle-grouped list" --> cookOut

    classDef ext fill:#fbe6df,stroke:#c2412a,color:#1f2420
    classDef proc fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    classDef store fill:#f3eee6,stroke:#8a8073,color:#1f2420
    class cookIn,cookOut ext
    class p1,p2,p3,p4,p5,p6,p7 proc
    class d1,d2,d3,d4,d5,d6 store
```

```mermaid
---
config:
  layout: elk
---
flowchart TB
    cookIn(["Home cook"])

    p1(("1 Authenticate"))
    p2(("2 Manage<br/>recipes"))
    p3(("3 Plan<br/>meals"))
    p4(("4 Cook / skip<br/>/ undo"))
    p5(("5 Manage<br/>pantry"))
    p6(("6 Generate<br/>shopping list"))
    p7(("7 Shop &amp;<br/>restock"))

    d1[("D1 users, sessions")]
    d2[("D2 recipes,<br/>recipe_ingredients")]
    d3[("D3 ingredients")]
    d4[("D4 meal_entries")]
    d5[("D5 pantry_items")]
    d6[("D6 shopping_lists,<br/>items")]

    cookOut(["Home cook*"])

    cookIn -- "email, password" --> p1
    cookIn -- "recipe + lines" --> p2
    cookIn -- "day, slot, servings" --> p3
    cookIn -- "cooked / skipped" --> p4
    cookIn -- "stock, best-before" --> p5
    cookIn -- "date range" --> p6
    cookIn -- "ticks, done" --> p7

    p1 <-- "hashes" --> d1
    p2 -- "recipe rows" --> d2
    p2 -- "new names, aisle" --> d3
    p3 -- "planned meal" --> d4
    p4 <-- "status, deductions" --> d4
    p4 <-- "deduct / restore" --> d5
    p5 <-- "stock" --> d5
    d4 -- "planned meals" --> p6
    d2 -- "lines to scale" --> p6
    d5 -- "stock" --> p6
    p6 -- "list + summary" --> d6
    p7 <-- "items" --> d6
    p7 -- "bought amounts" --> d5

    p1 -- "session cookie" --> cookOut
    p6 -- "aisle-grouped list" --> cookOut

    classDef ext fill:#fbe6df,stroke:#c2412a,color:#1f2420
    classDef proc fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    classDef store fill:#f3eee6,stroke:#8a8073,color:#1f2420
    class cookIn,cookOut ext
    class p1,p2,p3,p4,p5,p6,p7 proc
    class d1,d2,d3,d4,d5,d6 store
```

`Home cook*` is the same external entity drawn twice to keep the diagram readable.

## Cross-cutting concerns

| Concern          | Approach                                                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication   | Opaque session token in an `HttpOnly`, `SameSite=Lax` cookie; SHA-256 in the database; sliding expiry ([ADR 0004](adr/0004-database-sessions-and-argon2id.md)). |
| Authorization    | Every service function takes the user id and filters by it; unknown or foreign ids → 404, so ids can't be probed.                                               |
| CSRF             | `SameSite=Lax` plus an `Origin` check on POST/PUT/PATCH/DELETE in the route wrapper.                                                                            |
| Validation       | zod on every request body and query; the same schemas validate browser forms. Errors → 422 with `details.fieldErrors`.                                          |
| Error handling   | Services throw `AppError(status, code)`; the wrapper maps it to `{ error: { code, message, details? } }`. Unknown errors → 500, logged.                         |
| Concurrency      | Cooking, undo and list completion lock the affected rows (`FOR UPDATE`) inside one transaction.                                                                 |
| Rate limiting    | Fixed window per IP (+ email for sign-in), `AUTH_RATE_LIMIT` attempts per 15 minutes; 429 with `Retry-After`.                                                   |
| Security headers | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` removed.                                             |
| Time zones       | Meals are calendar dates. "Today" and week boundaries are computed in the user's IANA time zone.                                                                |
| Accessibility    | Semantic landmarks and headings, labelled controls, `aria-current` navigation, live servings output, visible focus rings, no browser dialogs.                   |
| Observability    | `/api/health` checks the database; unhandled API errors are logged with `console.error`.                                                                        |

## Deployment

<!-- mermaid:deployment -->

```mermaid
flowchart LR
    user["Browser<br/>(desktop / phone)"]

    subgraph host["Docker host — docker compose (project: forkcast)"]
        direction LR
        subgraph appc["container: app"]
            app["node server.js<br/>Next.js standalone<br/>user: node · port 3000<br/>HEALTHCHECK /api/health"]
        end
        subgraph migc["container: migrate (one-shot)"]
            mig["npm run db:migrate<br/>npm run db:seed (SEED_DEMO)"]
        end
        subgraph dbc["container: db"]
            pg[("postgres:16-alpine<br/>port 5432")]
        end
        vol[("volume: db-data")]
    end

    user -- "HTTP :3000<br/>(HTTPS via a reverse proxy in production)" --> app
    app -- "DATABASE_URL" --> pg
    mig -- "DATABASE_URL" --> pg
    pg --- vol
    mig -. "service_completed_successfully" .-> app
    pg -. "service_healthy" .-> mig

    classDef box fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    classDef data fill:#f3eee6,stroke:#8a8073,color:#1f2420
    class app,mig box
    class pg,vol data
```

```mermaid
flowchart LR
    user["Browser<br/>(desktop / phone)"]

    subgraph host["Docker host — docker compose (project: forkcast)"]
        direction LR
        subgraph appc["container: app"]
            app["node server.js<br/>Next.js standalone<br/>user: node · port 3000<br/>HEALTHCHECK /api/health"]
        end
        subgraph migc["container: migrate (one-shot)"]
            mig["npm run db:migrate<br/>npm run db:seed (SEED_DEMO)"]
        end
        subgraph dbc["container: db"]
            pg[("postgres:16-alpine<br/>port 5432")]
        end
        vol[("volume: db-data")]
    end

    user -- "HTTP :3000<br/>(HTTPS via a reverse proxy in production)" --> app
    app -- "DATABASE_URL" --> pg
    mig -- "DATABASE_URL" --> pg
    pg --- vol
    mig -. "service_completed_successfully" .-> app
    pg -. "service_healthy" .-> mig

    classDef box fill:#e2efe7,stroke:#2f6f4f,color:#1f2420
    classDef data fill:#f3eee6,stroke:#8a8073,color:#1f2420
    class app,mig box
    class pg,vol data
```

- `docker compose up --build` runs PostgreSQL, a one-shot `migrate` container (migrations + demo
  seed, skippable with `SEED_DEMO=false`) and the `app` container.
- The `app` image is the Next.js standalone server (`NEXT_OUTPUT=standalone` at build time) on
  `node:22-bookworm-slim`, running as the unprivileged `node` user with a health check.
- In production put a TLS-terminating reverse proxy in front and keep `COOKIE_SECURE=auto`
  (or `true`). See [How-to guides](HOW-TO.md#deploy-behind-a-reverse-proxy).

## Known limitations

- The sign-in rate limiter is in memory, so limits are per process. Use one replica or move it to
  a shared store (Redis or a PostgreSQL table) before scaling out.
- Sessions renew only on API calls; a user who only reads pages for a full `SESSION_TTL_DAYS`
  would be signed out at expiry.
- Volume and mass never convert into each other (no densities), so "1 cup flour" is not
  subtracted from "1 kg flour" in the pantry.
- One household per account; there is no sharing between accounts yet.
- No offline mode; the shopping list needs a connection to save ticks.
