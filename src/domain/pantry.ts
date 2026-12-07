import { type UnitCode, convert, roundTo } from './units';

export interface PantryRow {
  id: string;
  ingredientId: string;
  quantity: number;
  unit: UnitCode;
}

export interface MealIngredient {
  ingredientId: string;
  quantity: number | null;
  unit: UnitCode;
}

/** What cooking a meal took out of one pantry row, in that row's unit. */
export interface PantryDeduction {
  pantryItemId: string;
  ingredientId: string;
  quantity: number;
  unit: UnitCode;
}

/**
 * Work out what to take out of the pantry when a meal is cooked.
 * Only rows with a compatible unit are touched, and a row never goes below zero.
 * The result is stored on the meal so "undo" can put back exactly the same amounts.
 */
export function planPantryDeductions(
  ingredients: MealIngredient[],
  pantry: PantryRow[],
): PantryDeduction[] {
  const left = new Map(pantry.map((p) => [p.ingredientId, { ...p }]));
  const taken = new Map<string, PantryDeduction>();

  for (const ing of ingredients) {
    if (ing.quantity === null || ing.quantity <= 0) continue;
    const row = left.get(ing.ingredientId);
    if (!row || row.quantity <= 0) continue;
    const want = convert(ing.quantity, ing.unit, row.unit);
    if (want === null) continue;
    const take = roundTo(Math.min(want, row.quantity), 3);
    if (take <= 0) continue;
    row.quantity = roundTo(row.quantity - take, 3);
    const prev = taken.get(row.id);
    if (prev) prev.quantity = roundTo(prev.quantity + take, 3);
    else
      taken.set(row.id, {
        pantryItemId: row.id,
        ingredientId: row.ingredientId,
        quantity: take,
        unit: row.unit,
      });
  }
  return [...taken.values()];
}

/**
 * Add a bought amount to existing pantry stock. Returns the new quantity in the
 * pantry row's unit, or null when the units can't be combined.
 */
export function addToStock(
  stock: { quantity: number; unit: UnitCode },
  add: { quantity: number; unit: UnitCode },
): number | null {
  const converted = convert(add.quantity, add.unit, stock.unit);
  if (converted === null) return null;
  return roundTo(stock.quantity + converted, 3);
}
