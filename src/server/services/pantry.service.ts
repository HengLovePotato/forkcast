import 'server-only';
import { and, asc, eq, gt, isNotNull, lte } from 'drizzle-orm';
import type { Aisle } from '@/domain/aisles';
import { aisleRank } from '@/domain/aisles';
import type { UnitCode } from '@/domain/units';
import type { PantryPatch, PantryUpsertInput } from '@/lib/schemas';
import { getDb } from '../db/client';
import { ingredients, pantryItems } from '../db/schema';
import { notFound } from '../http/errors';
import { findOrCreateIngredients, nameKey } from './ingredient.service';

export interface PantryView {
  id: string;
  ingredientId: string;
  name: string;
  aisle: Aisle;
  isStaple: boolean;
  quantity: number;
  unit: UnitCode;
  bestBefore: string | null;
  updatedAt: Date;
}

const select = {
  id: pantryItems.id,
  ingredientId: pantryItems.ingredientId,
  name: ingredients.name,
  aisle: ingredients.aisle,
  isStaple: ingredients.isStaple,
  quantity: pantryItems.quantity,
  unit: pantryItems.unit,
  bestBefore: pantryItems.bestBefore,
  updatedAt: pantryItems.updatedAt,
};

export async function listPantry(userId: string): Promise<PantryView[]> {
  const rows = await getDb()
    .select(select)
    .from(pantryItems)
    .innerJoin(ingredients, eq(ingredients.id, pantryItems.ingredientId))
    .where(eq(pantryItems.userId, userId))
    .orderBy(asc(ingredients.nameKey));
  return rows.sort(
    (a, b) => aisleRank(a.aisle) - aisleRank(b.aisle) || a.name.localeCompare(b.name),
  );
}

async function getItem(userId: string, id: string): Promise<PantryView> {
  const [row] = await getDb()
    .select(select)
    .from(pantryItems)
    .innerJoin(ingredients, eq(ingredients.id, pantryItems.ingredientId))
    .where(and(eq(pantryItems.id, id), eq(pantryItems.userId, userId)));
  if (!row) throw notFound('Pantry item');
  return row;
}

/** Set the stock of an ingredient (by name), creating the ingredient if needed. */
export async function upsertPantryItem(
  userId: string,
  input: PantryUpsertInput,
): Promise<PantryView> {
  const id = await getDb().transaction(async (tx) => {
    const ing = (await findOrCreateIngredients(tx, userId, [input.name])).get(nameKey(input.name))!;
    const [row] = await tx
      .insert(pantryItems)
      .values({
        userId,
        ingredientId: ing.id,
        quantity: input.quantity,
        unit: input.unit,
        bestBefore: input.bestBefore,
      })
      .onConflictDoUpdate({
        target: [pantryItems.userId, pantryItems.ingredientId],
        set: {
          quantity: input.quantity,
          unit: input.unit,
          bestBefore: input.bestBefore,
          updatedAt: new Date(),
        },
      })
      .returning({ id: pantryItems.id });
    return row!.id;
  });
  return getItem(userId, id);
}

export async function updatePantryItem(
  userId: string,
  id: string,
  patch: PantryPatch,
): Promise<PantryView> {
  const updated = await getDb()
    .update(pantryItems)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(pantryItems.id, id), eq(pantryItems.userId, userId)))
    .returning({ id: pantryItems.id });
  if (updated.length === 0) throw notFound('Pantry item');
  return getItem(userId, id);
}

export async function deletePantryItem(userId: string, id: string): Promise<void> {
  const deleted = await getDb()
    .delete(pantryItems)
    .where(and(eq(pantryItems.id, id), eq(pantryItems.userId, userId)))
    .returning({ id: pantryItems.id });
  if (deleted.length === 0) throw notFound('Pantry item');
}

/** Items whose best-before date is on or before `until` (includes already expired). */
export async function expiringBy(userId: string, until: string): Promise<PantryView[]> {
  return getDb()
    .select(select)
    .from(pantryItems)
    .innerJoin(ingredients, eq(ingredients.id, pantryItems.ingredientId))
    .where(
      and(
        eq(pantryItems.userId, userId),
        isNotNull(pantryItems.bestBefore),
        lte(pantryItems.bestBefore, until),
        gt(pantryItems.quantity, 0),
      ),
    )
    .orderBy(asc(pantryItems.bestBefore), asc(ingredients.nameKey));
}
