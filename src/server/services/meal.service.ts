import 'server-only';
import { and, asc, between, eq, inArray, sql } from 'drizzle-orm';
import { MEAL_SLOTS, type MealSlot, type MealStatus, canTransition } from '@/domain/meal-status';
import { type PantryDeduction, addToStock, planPantryDeductions } from '@/domain/pantry';
import { scaleQuantity } from '@/domain/scaling';
import type { MealInput, MealPatch } from '@/lib/schemas';
import { type Executor, getDb } from '../db/client';
import { mealEntries, pantryItems, recipes, type MealEntry } from '../db/schema';
import { conflict, invalidTransition, notFound } from '../http/errors';
import { loadRecipeLines } from './recipe.service';

export interface MealView {
  id: string;
  date: string;
  slot: MealSlot;
  servings: number;
  status: MealStatus;
  note: string;
  recipe: { id: string; title: string; servings: number; totalMinutes: number | null };
  pantryDeductions: PantryDeduction[];
  cookedAt: Date | null;
}

const slotOrder = sql`array_position(array[${sql.join(
  MEAL_SLOTS.map((s) => sql`${s}`),
  sql`, `,
)}]::meal_slot[], ${mealEntries.slot})`;

async function selectMeals(tx: Executor, where: ReturnType<typeof and>): Promise<MealView[]> {
  const rows = await tx
    .select({ meal: mealEntries, recipe: recipes })
    .from(mealEntries)
    .innerJoin(recipes, eq(recipes.id, mealEntries.recipeId))
    .where(where)
    .orderBy(asc(mealEntries.date), slotOrder, asc(mealEntries.createdAt));
  return rows.map(({ meal, recipe }) => ({
    id: meal.id,
    date: meal.date,
    slot: meal.slot,
    servings: meal.servings,
    status: meal.status,
    note: meal.note,
    pantryDeductions: meal.pantryDeductions,
    cookedAt: meal.cookedAt,
    recipe: {
      id: recipe.id,
      title: recipe.title,
      servings: recipe.servings,
      totalMinutes:
        recipe.prepMinutes === null && recipe.cookMinutes === null
          ? null
          : (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0),
    },
  }));
}

export function listMeals(userId: string, from: string, to: string): Promise<MealView[]> {
  return selectMeals(
    getDb(),
    and(eq(mealEntries.userId, userId), between(mealEntries.date, from, to)),
  );
}

export async function getMeal(userId: string, id: string): Promise<MealView> {
  const [meal] = await selectMeals(
    getDb(),
    and(eq(mealEntries.id, id), eq(mealEntries.userId, userId)),
  );
  if (!meal) throw notFound('Meal');
  return meal;
}

async function assertRecipeOwned(tx: Executor, userId: string, recipeId: string) {
  const r = await tx.query.recipes.findFirst({
    where: and(eq(recipes.id, recipeId), eq(recipes.userId, userId)),
    columns: { id: true },
  });
  if (!r) throw notFound('Recipe');
}

export async function createMeal(userId: string, input: MealInput): Promise<MealView> {
  const db = getDb();
  await assertRecipeOwned(db, userId, input.recipeId);
  const [row] = await db
    .insert(mealEntries)
    .values({ ...input, userId })
    .returning({ id: mealEntries.id });
  return getMeal(userId, row!.id);
}

export async function updateMeal(userId: string, id: string, patch: MealPatch): Promise<MealView> {
  const db = getDb();
  const meal = await db.query.mealEntries.findFirst({
    where: and(eq(mealEntries.id, id), eq(mealEntries.userId, userId)),
  });
  if (!meal) throw notFound('Meal');
  if (
    meal.status === 'cooked' &&
    patch.servings !== undefined &&
    patch.servings !== meal.servings
  ) {
    throw conflict('This meal is already cooked. Undo it first to change the servings.');
  }
  await db
    .update(mealEntries)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(mealEntries.id, id));
  return getMeal(userId, id);
}

export async function deleteMeal(userId: string, id: string): Promise<void> {
  const deleted = await getDb()
    .delete(mealEntries)
    .where(and(eq(mealEntries.id, id), eq(mealEntries.userId, userId)))
    .returning({ id: mealEntries.id });
  if (deleted.length === 0) throw notFound('Meal');
}

/** Take a cooked meal's ingredients out of the pantry; returns what was taken. */
async function deductPantry(
  tx: Executor,
  userId: string,
  meal: MealEntry,
): Promise<PantryDeduction[]> {
  const recipe = await tx.query.recipes.findFirst({ where: eq(recipes.id, meal.recipeId) });
  if (!recipe) throw notFound('Recipe');
  const lines = (await loadRecipeLines(tx, [recipe.id])).get(recipe.id) ?? [];
  const ingredientIds = [...new Set(lines.map((l) => l.ingredientId))];
  if (ingredientIds.length === 0) return [];
  const stock = await tx
    .select()
    .from(pantryItems)
    .where(and(eq(pantryItems.userId, userId), inArray(pantryItems.ingredientId, ingredientIds)))
    .for('update');
  const deductions = planPantryDeductions(
    lines.map((l) => ({
      ingredientId: l.ingredientId,
      unit: l.unit,
      quantity: scaleQuantity(l.quantity, recipe.servings, meal.servings),
    })),
    stock,
  );
  for (const d of deductions) {
    await tx
      .update(pantryItems)
      .set({
        quantity: sql`greatest(${pantryItems.quantity} - ${d.quantity}, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(pantryItems.id, d.pantryItemId));
  }
  return deductions;
}

/** Put back exactly what cooking took, even if the pantry row changed or was removed since. */
async function restorePantry(tx: Executor, userId: string, deductions: PantryDeduction[]) {
  for (const d of deductions) {
    const row = await tx.query.pantryItems.findFirst({
      where: and(eq(pantryItems.userId, userId), eq(pantryItems.ingredientId, d.ingredientId)),
    });
    if (!row) {
      await tx.insert(pantryItems).values({
        userId,
        ingredientId: d.ingredientId,
        quantity: d.quantity,
        unit: d.unit,
      });
      continue;
    }
    const next = addToStock(row, d);
    if (next === null) continue; // unit changed to something incompatible; leave it alone
    await tx
      .update(pantryItems)
      .set({ quantity: next, updatedAt: new Date() })
      .where(eq(pantryItems.id, row.id));
  }
}

/**
 * Move a meal through its lifecycle (see domain/meal-status.ts). Cooking deducts the
 * scaled ingredients from the pantry; undoing a cooked meal restores them. Runs in one
 * transaction with the meal row locked, so double clicks can't deduct twice.
 */
export async function transitionMeal(
  userId: string,
  id: string,
  to: MealStatus,
): Promise<MealView> {
  await getDb().transaction(async (tx) => {
    const [meal] = await tx
      .select()
      .from(mealEntries)
      .where(and(eq(mealEntries.id, id), eq(mealEntries.userId, userId)))
      .for('update');
    if (!meal) throw notFound('Meal');
    if (!canTransition(meal.status, to)) {
      throw invalidTransition(`A ${meal.status} meal can't be marked as ${to}.`);
    }
    const now = new Date();
    if (to === 'cooked') {
      const deductions = await deductPantry(tx, userId, meal);
      await tx
        .update(mealEntries)
        .set({ status: 'cooked', cookedAt: now, pantryDeductions: deductions, updatedAt: now })
        .where(eq(mealEntries.id, id));
    } else if (meal.status === 'cooked') {
      await restorePantry(tx, userId, meal.pantryDeductions);
      await tx
        .update(mealEntries)
        .set({ status: to, cookedAt: null, pantryDeductions: [], updatedAt: now })
        .where(eq(mealEntries.id, id));
    } else {
      await tx
        .update(mealEntries)
        .set({ status: to, updatedAt: now })
        .where(eq(mealEntries.id, id));
    }
  });
  return getMeal(userId, id);
}

export interface WeekStats {
  planned: number;
  cooked: number;
  skipped: number;
}

export async function statsBetween(userId: string, from: string, to: string): Promise<WeekStats> {
  const rows = await getDb()
    .select({ status: mealEntries.status, n: sql<number>`count(*)::int` })
    .from(mealEntries)
    .where(and(eq(mealEntries.userId, userId), between(mealEntries.date, from, to)))
    .groupBy(mealEntries.status);
  const stats: WeekStats = { planned: 0, cooked: 0, skipped: 0 };
  for (const r of rows) stats[r.status] = r.n;
  return stats;
}
