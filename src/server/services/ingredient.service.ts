import 'server-only';
import { and, asc, count, eq, ilike, inArray, sql } from 'drizzle-orm';
import { guessAisle } from '@/domain/aisles';
import type { IngredientPatch } from '@/lib/schemas';
import { type Executor, getDb } from '../db/client';
import { ingredients, pantryItems, recipeIngredients, type Ingredient } from '../db/schema';
import { conflict, notFound } from '../http/errors';

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function nameKey(name: string): string {
  return cleanName(name).toLowerCase();
}

/**
 * Look up ingredients by name (case-insensitive) and create the missing ones with a
 * guessed aisle. Returns a map keyed by `nameKey`.
 */
export async function findOrCreateIngredients(
  tx: Executor,
  userId: string,
  names: string[],
): Promise<Map<string, Ingredient>> {
  const wanted = new Map<string, string>();
  for (const n of names) wanted.set(nameKey(n), cleanName(n));
  if (wanted.size === 0) return new Map();

  const keys = [...wanted.keys()];
  await tx
    .insert(ingredients)
    .values(keys.map((k) => ({ userId, name: wanted.get(k)!, nameKey: k, aisle: guessAisle(k) })))
    .onConflictDoNothing({ target: [ingredients.userId, ingredients.nameKey] });

  const rows = await tx
    .select()
    .from(ingredients)
    .where(and(eq(ingredients.userId, userId), inArray(ingredients.nameKey, keys)));
  return new Map(rows.map((r) => [r.nameKey, r]));
}

export interface IngredientWithUsage extends Ingredient {
  recipeCount: number;
  inPantry: boolean;
}

export async function listIngredients(userId: string, q?: string): Promise<IngredientWithUsage[]> {
  const db = getDb();
  const usage = db
    .select({ ingredientId: recipeIngredients.ingredientId, n: count().as('n') })
    .from(recipeIngredients)
    .groupBy(recipeIngredients.ingredientId)
    .as('usage');
  const rows = await db
    .select({
      ingredient: ingredients,
      recipeCount: sql<number>`coalesce(${usage.n}, 0)::int`,
      inPantry: sql<boolean>`${pantryItems.id} is not null`,
    })
    .from(ingredients)
    .leftJoin(usage, eq(usage.ingredientId, ingredients.id))
    .leftJoin(pantryItems, eq(pantryItems.ingredientId, ingredients.id))
    .where(
      and(
        eq(ingredients.userId, userId),
        q ? ilike(ingredients.name, `%${q.replace(/[%_\\]/g, '\\$&')}%`) : undefined,
      ),
    )
    .orderBy(asc(ingredients.nameKey));
  return rows.map((r) => ({ ...r.ingredient, recipeCount: r.recipeCount, inPantry: r.inPantry }));
}

export async function updateIngredient(
  userId: string,
  id: string,
  patch: IngredientPatch,
): Promise<Ingredient> {
  const db = getDb();
  const values: Partial<Ingredient> = {};
  if (patch.aisle !== undefined) values.aisle = patch.aisle;
  if (patch.isStaple !== undefined) values.isStaple = patch.isStaple;
  if (patch.name !== undefined) {
    values.name = cleanName(patch.name);
    values.nameKey = nameKey(patch.name);
    const clash = await db.query.ingredients.findFirst({
      where: and(eq(ingredients.userId, userId), eq(ingredients.nameKey, values.nameKey)),
    });
    if (clash && clash.id !== id)
      throw conflict(`You already have an ingredient called "${clash.name}".`);
  }
  const [row] = await db
    .update(ingredients)
    .set(values)
    .where(and(eq(ingredients.id, id), eq(ingredients.userId, userId)))
    .returning();
  if (!row) throw notFound('Ingredient');
  return row;
}

export async function deleteIngredient(userId: string, id: string): Promise<void> {
  const db = getDb();
  const existing = await db.query.ingredients.findFirst({
    where: and(eq(ingredients.id, id), eq(ingredients.userId, userId)),
  });
  if (!existing) throw notFound('Ingredient');
  const [used] = await db
    .select({ n: count() })
    .from(recipeIngredients)
    .where(eq(recipeIngredients.ingredientId, id));
  if ((used?.n ?? 0) > 0) {
    throw conflict(
      `"${existing.name}" is used in ${used!.n} recipe(s). Remove it from them first.`,
    );
  }
  await db.delete(ingredients).where(eq(ingredients.id, id));
}
