import { type Aisle, aisleRank } from './aisles';
import {
  type UnitCode,
  UNITS,
  areCompatible,
  baseUnit,
  convert,
  dimensionKey,
  normalizeMetric,
  roundTo,
} from './units';

/** One ingredient needed by one planned meal, already scaled to the meal's servings. */
export interface IngredientNeed {
  ingredientId: string;
  name: string;
  aisle: Aisle;
  isStaple: boolean;
  quantity: number | null;
  unit: UnitCode;
  recipeTitle: string;
}

export interface PantryStock {
  ingredientId: string;
  quantity: number;
  unit: UnitCode;
}

export interface ShoppingLine {
  ingredientId: string;
  name: string;
  aisle: Aisle;
  /** Amount to buy after subtracting the pantry; null = "as needed". */
  quantity: number | null;
  unit: UnitCode;
  recipes: string[];
}

export interface CoveredLine {
  ingredientId: string;
  name: string;
  quantity: number;
  unit: UnitCode;
}

export interface ShoppingPlan {
  items: ShoppingLine[];
  /** Ingredients the pantry already fully covers. */
  coveredByPantry: CoveredLine[];
  /** Staples (salt, oil…) that were left off on purpose. */
  staplesSkipped: string[];
}

const EPSILON = 1e-6;

interface Group {
  ingredientId: string;
  name: string;
  aisle: Aisle;
  units: Set<UnitCode>;
  /** Sum in `sumUnit`. */
  total: number;
  sumUnit: UnitCode;
  recipes: Set<string>;
}

/** Round an amount up to something you can actually buy. */
export function roundForPurchase(quantity: number, unit: UnitCode): { quantity: number; unit: UnitCode } {
  const dim = UNITS[unit].dimension;
  if (dim === 'count' || dim === 'other') {
    return { quantity: Math.ceil(quantity - EPSILON), unit };
  }
  const n = normalizeMetric(quantity, unit);
  if (n.unit === 'g' || n.unit === 'ml') return { quantity: Math.ceil(n.quantity - EPSILON), unit: n.unit };
  // kg, l and spoon/cup measures: round up to the next quarter.
  return { quantity: Math.ceil(n.quantity * 4 - EPSILON) / 4, unit: n.unit };
}

/**
 * Turn the ingredients of every planned meal into one shopping list.
 *
 * 1. Staples are skipped (but reported).
 * 2. Needs are grouped per ingredient and per unit dimension. When every need uses the
 *    same unit the sum keeps that unit ("3 cups"); otherwise it is summed in the base
 *    unit (g, ml or pc).
 * 3. Matching pantry stock is subtracted when its unit is compatible. Fully covered
 *    groups move to `coveredByPantry`.
 * 4. "As needed" amounts only appear when no measured amount of the same ingredient does.
 * 5. Remaining amounts are rounded up to buyable sizes and sorted by aisle, then name.
 */
export function buildShoppingPlan(needs: IngredientNeed[], pantry: PantryStock[]): ShoppingPlan {
  const staples = new Set<string>();
  const groups = new Map<string, Group>();
  const unmeasured = new Map<string, { need: IngredientNeed; recipes: Set<string> }>();

  for (const need of needs) {
    if (need.isStaple) {
      staples.add(need.name);
      continue;
    }
    if (need.quantity === null || need.quantity <= 0) {
      const existing = unmeasured.get(need.ingredientId);
      if (existing) existing.recipes.add(need.recipeTitle);
      else unmeasured.set(need.ingredientId, { need, recipes: new Set([need.recipeTitle]) });
      continue;
    }
    const key = `${need.ingredientId}|${dimensionKey(need.unit)}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        ingredientId: need.ingredientId,
        name: need.name,
        aisle: need.aisle,
        units: new Set(),
        total: 0,
        sumUnit: need.unit,
        recipes: new Set(),
      };
      groups.set(key, g);
    }
    g.recipes.add(need.recipeTitle);
    if (g.units.size > 0 && !g.units.has(need.unit) && g.sumUnit !== baseUnit(need.unit)) {
      // Switch the running total to the base unit the first time units differ.
      const base = baseUnit(need.unit);
      g.total = convert(g.total, g.sumUnit, base) ?? g.total;
      g.sumUnit = base;
    }
    g.units.add(need.unit);
    g.total += convert(need.quantity, need.unit, g.sumUnit) ?? 0;
  }

  // Pantry stock can be shared by several groups of the same ingredient; track what is left.
  const remainingStock = new Map<string, PantryStock>();
  for (const p of pantry) remainingStock.set(p.ingredientId, { ...p });

  const items: ShoppingLine[] = [];
  const covered: CoveredLine[] = [];
  const measuredIds = new Set<string>();

  for (const g of groups.values()) {
    measuredIds.add(g.ingredientId);
    let needed = g.total;
    const stock = remainingStock.get(g.ingredientId);
    if (stock && stock.quantity > EPSILON && areCompatible(stock.unit, g.sumUnit)) {
      const have = convert(stock.quantity, stock.unit, g.sumUnit) ?? 0;
      const used = Math.min(have, needed);
      needed -= used;
      stock.quantity -= convert(used, g.sumUnit, stock.unit) ?? 0;
    }
    if (needed <= EPSILON) {
      const shown = normalizeMetric(g.total, g.sumUnit);
      covered.push({
        ingredientId: g.ingredientId,
        name: g.name,
        quantity: roundTo(shown.quantity, 2),
        unit: shown.unit,
      });
      continue;
    }
    const buy = roundForPurchase(needed, g.sumUnit);
    items.push({
      ingredientId: g.ingredientId,
      name: g.name,
      aisle: g.aisle,
      quantity: buy.quantity,
      unit: buy.unit,
      recipes: [...g.recipes].sort(),
    });
  }

  for (const { need, recipes } of unmeasured.values()) {
    if (measuredIds.has(need.ingredientId)) continue;
    const stock = remainingStock.get(need.ingredientId);
    if (stock && stock.quantity > EPSILON) continue; // something is in the pantry already
    items.push({
      ingredientId: need.ingredientId,
      name: need.name,
      aisle: need.aisle,
      quantity: null,
      unit: need.unit,
      recipes: [...recipes].sort(),
    });
  }

  items.sort((a, b) => aisleRank(a.aisle) - aisleRank(b.aisle) || a.name.localeCompare(b.name));
  covered.sort((a, b) => a.name.localeCompare(b.name));

  return { items, coveredByPantry: covered, staplesSkipped: [...staples].sort() };
}
