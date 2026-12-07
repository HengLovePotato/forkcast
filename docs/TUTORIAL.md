# Tutorial: plan your first week

In about fifteen minutes you'll go from an empty account to a finished shopping trip, and see
how Forkcast keeps your pantry in step. You need the app running locally — follow the
[quick start](../README.md#quick-start) first, then open <http://localhost:3000>.

## 1. Create an account

1. Click **Create account**, enter a name, email and a password of at least 8 characters.
2. You land on **Today**. It's empty: nothing is planned yet.
3. Open **Settings** (your name, top right). Set **People you cook for** — new meals default to
   this many servings — and check your **time zone** and **week start**. Save.

## 2. Add two recipes

1. Go to **Recipes → New recipe**.
2. Title `Garlic noodles`, servings `2`, tags `quick, dinner`.
3. Ingredients (amount, unit, name):
   - `200` `g` `Egg noodles`
   - `4` `clove` `Garlic`
   - `30` `g` `Butter`
   - leave the amount empty, unit `bunch`, `Spring onions` — an empty amount means "as needed".
4. Click **Create recipe**. On the recipe page, press **+** twice: the amounts rescale to
   4 servings (400 g noodles, 8 cloves of garlic).
5. Add a second recipe, `Tomato eggs`, servings `2`: `4` `pc` `Eggs`, `3` `pc` `Tomatoes`, `1` `tbsp` `Olive oil`, `1` `pinch` `Salt`.

## 3. Tell Forkcast what you already have

1. Open **Pantry**. Set `Butter` to `250 g` and `Eggs` to `2 pcs` with a best-before date in two
   days.
2. Switch to **Ingredients & staples**. Tick **Staple** for `Salt` and `Olive oil` — you always
   have them, so they will never appear on a shopping list. Check that each ingredient sits in
   the right aisle and change it if not.

## 4. Plan the week

1. Open **Plan**. Each row is a day; columns are breakfast, lunch, dinner and snack.
2. On tomorrow's row click **+ Add meal**, choose `Garlic noodles`, **Dinner**, `4` servings.
3. Add `Tomato eggs` for breakfast the day after, `2` servings.

## 5. Build the shopping list

1. Click **Shopping list for this week**. Forkcast:
   - scales each meal (noodles for 4 = twice the recipe),
   - subtracts the pantry (your 2 eggs cover half of the 4 you need; the butter is covered entirely),
   - leaves out salt and olive oil (staples),
   - rounds amounts up and groups them by aisle.
2. The sidebar shows what the pantry already covers and which staples were skipped.
3. At the shop, tick items as they go in the trolley. Add anything extra (say `Kitchen paper`,
   `1 pack`) with the form at the bottom.
4. Press **Done shopping**: everything ticked with an amount is added to the pantry, and the list
   is locked.

## 6. Cook

1. Back on **Today** (or **Plan**) press **Cooked** on the noodles. The scaled ingredients come
   out of the pantry — check **Pantry**: butter dropped by 60 g.
2. Changed your mind? **Undo cooked** puts back exactly what was taken.
3. Didn't cook something? **Skip** it; skipped meals don't go on future lists.

## Where next

- Explore the demo account (`demo@forkcast.app` / `forkcast-demo`) for a lived-in example.
- Read [how the shopping list is computed](ARCHITECTURE.md#generating-and-using-a-shopping-list-core-flow).
- Script it: everything you just did is available in the [REST API](API.md).
