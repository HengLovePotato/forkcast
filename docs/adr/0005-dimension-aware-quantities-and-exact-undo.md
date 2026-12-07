# 5. Dimension-aware quantities and stored pantry deductions

- Status: accepted
- Date: 2026-12-08

## Context and problem statement

Recipes say "1½ cups flour", "2 cloves garlic" or "200 g spinach"; the pantry may hold flour in
kilograms. Shopping lists must merge these sensibly, and cooking a meal should take ingredients
out of stock in a way that can be undone without drift.

## Considered options for quantities

1. Free-text amounts (what most recipe sites store).
2. Convert everything to grams/millilitres on input.
3. **A fixed unit vocabulary with dimensions** (mass, volume, count, and named units like `clove`
   or `can` that only add up with themselves), converting only inside a dimension.

## Considered options for undo

1. Recompute the deduction from the current recipe when undoing.
2. **Store the exact deductions on the meal when it is cooked** and add them back on undo.

## Decision outcome

- Quantities: option **3** (`src/domain/units.ts`). Volume and mass are never converted into
  each other because that needs per-ingredient densities; incompatible lines stay separate on the
  list rather than being guessed. When every need uses the same unit the list keeps that unit
  ("3 cups"), otherwise it sums in the base unit and promotes large amounts (1500 g → 1.5 kg).
  Amounts to buy are rounded up (whole pieces, whole grams, quarter cups).
- Undo: option **2**. `meal_entries.pantry_deductions` (jsonb) records `pantryItemId`,
  `ingredientId`, quantity and unit. The recipe may be edited after cooking, so recomputing would
  drift; stored deductions make undo exact, and a deleted pantry row is recreated.

### Consequences

- Good: lists are predictable and fully unit-tested (`tests/unit/shopping.test.ts`).
- Good: cook/undo is idempotent under double clicks because the meal row is locked
  (`SELECT … FOR UPDATE`) and the status machine rejects repeated moves.
- Bad: "1 cup flour" on a list is not subtracted from "1 kg flour" in the pantry. The UI says so
  ("not added: different unit") and the user can fix the unit in the pantry.
