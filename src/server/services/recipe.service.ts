import 'server-only';
import { and, arrayContains, asc, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { Aisle } from '@/domain/aisles';
import type { UnitCode } from '@/domain/units';
import type { IngredientLineInput, RecipeInput, RecipePatch } from '@/lib/schemas';
import { type Executor, getDb } from '../db/client';
import { ingredients, mealEntries, recipeIngredients, recipes, type Recipe } from '../db/schema';
import { notFound } from '../http/errors';
import { findOrCreateIngredients, nameKey } from './ingredient.service';

export interface RecipeLine {
  id: string;
  ingredientId: string;
  name: string;
  aisle: Aisle;
  isStaple: boolean;
  quantity: number | null;
  unit: UnitCode;
  note: string;
  position: number;
}

export interface RecipeDetail extends Recipe {
  ingredients: RecipeLine[];
}

export interface RecipeSummary {
  id: string;
  title: string;
  description: string;
  servings: number;
  totalMinutes: number | null;
  tags: string[];
  isFavorite: boolean;
  ingredientCount: number;
  updatedAt: Date;
}

const escapeLike = (s: string) => s.replace(/[%_\\]/g, '\\$&');

export async function listRecipes(
  userId: string,
  filter: { q?: string; tag?: string; favorite?: boolean } = {},
): Promise<RecipeSummary[]> {
  const db = getDb();
  const lines = db
    .select({ recipeId: recipeIngredients.recipeId, n: count().as('n') })
    .from(recipeIngredients)
    .groupBy(recipeIngredients.recipeId)
    .as('lines');
  const q = filter.q?.trim();
  const rows = await db
    .select({ recipe: recipes, ingredientCount: sql<number>`coalesce(${lines.n}, 0)::int` })
    .from(recipes)
    .leftJoin(lines, eq(lines.recipeId, recipes.id))
    .where(
      and(
        eq(recipes.userId, userId),
        q
          ? or(
              ilike(recipes.title, `%${escapeLike(q)}%`),
              ilike(recipes.description, `%${escapeLike(q)}%`),
            )
          : undefined,
        filter.tag ? arrayContains(recipes.tags, [filter.tag]) : undefined,
        filter.favorite ? eq(recipes.isFavorite, true) : undefined,
      ),
    )
    .orderBy(desc(recipes.isFavorite), asc(recipes.title));
  return rows.map(({ recipe: r, ingredientCount }) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    servings: r.servings,
    totalMinutes:
      r.prepMinutes === null && r.cookMinutes === null
        ? null
        : (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0),
    tags: r.tags,
    isFavorite: r.isFavorite,
    ingredientCount,
    updatedAt: r.updatedAt,
  }));
}

export async function listTags(userId: string): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ tag: sql<string>`unnest(${recipes.tags})` })
    .from(recipes)
    .where(eq(recipes.userId, userId));
  return rows.map((r) => r.tag).sort();
}

export async function loadRecipeLines(
  tx: Executor,
  recipeIds: string[],
): Promise<Map<string, RecipeLine[]>> {
  const result = new Map<string, RecipeLine[]>();
  if (recipeIds.length === 0) return result;
  const rows = await tx
    .select({
      recipeId: recipeIngredients.recipeId,
      id: recipeIngredients.id,
      ingredientId: recipeIngredients.ingredientId,
      name: ingredients.name,
      aisle: ingredients.aisle,
      isStaple: ingredients.isStaple,
      quantity: recipeIngredients.quantity,
      unit: recipeIngredients.unit,
      note: recipeIngredients.note,
      position: recipeIngredients.position,
    })
    .from(recipeIngredients)
    .innerJoin(ingredients, eq(ingredients.id, recipeIngredients.ingredientId))
    .where(inArray(recipeIngredients.recipeId, recipeIds))
    .orderBy(asc(recipeIngredients.position));
  for (const { recipeId, ...line } of rows) {
    const list = result.get(recipeId) ?? [];
    list.push(line);
    result.set(recipeId, list);
  }
  return result;
}

export async function getRecipe(userId: string, id: string): Promise<RecipeDetail> {
  const db = getDb();
  const recipe = await db.query.recipes.findFirst({
    where: and(eq(recipes.id, id), eq(recipes.userId, userId)),
  });
  if (!recipe) throw notFound('Recipe');
  const lines = await loadRecipeLines(db, [id]);
  return { ...recipe, ingredients: lines.get(id) ?? [] };
}

async function writeLines(
  tx: Executor,
  userId: string,
  recipeId: string,
  lines: IngredientLineInput[],
) {
  const byKey = await findOrCreateIngredients(
    tx,
    userId,
    lines.map((l) => l.name),
  );
  await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId));
  await tx.insert(recipeIngredients).values(
    lines.map((l, position) => ({
      recipeId,
      ingredientId: byKey.get(nameKey(l.name))!.id,
      position,
      quantity: l.quantity,
      unit: l.unit,
      note: l.note ?? '',
    })),
  );
}

export async function createRecipe(userId: string, input: RecipeInput): Promise<RecipeDetail> {
  const { ingredients: lines, ...fields } = input;
  const id = await getDb().transaction(async (tx) => {
    const [recipe] = await tx
      .insert(recipes)
      .values({ ...fields, userId })
      .returning({ id: recipes.id });
    await writeLines(tx, userId, recipe!.id, lines);
    return recipe!.id;
  });
  return getRecipe(userId, id);
}

export async function updateRecipe(
  userId: string,
  id: string,
  patch: RecipePatch,
): Promise<RecipeDetail> {
  const { ingredients: lines, ...fields } = patch;
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .update(recipes)
      .set({ ...fields, updatedAt: new Date() })
      .where(and(eq(recipes.id, id), eq(recipes.userId, userId)))
      .returning({ id: recipes.id });
    if (!row) throw notFound('Recipe');
    if (lines) await writeLines(tx, userId, id, lines);
  });
  return getRecipe(userId, id);
}

/** Deleting a recipe removes its meals from the plan too; returns how many. */
export async function deleteRecipe(userId: string, id: string): Promise<{ mealsRemoved: number }> {
  return getDb().transaction(async (tx) => {
    const [meals] = await tx
      .select({ n: count() })
      .from(mealEntries)
      .where(and(eq(mealEntries.recipeId, id), eq(mealEntries.userId, userId)));
    const deleted = await tx
      .delete(recipes)
      .where(and(eq(recipes.id, id), eq(recipes.userId, userId)))
      .returning({ id: recipes.id });
    if (deleted.length === 0) throw notFound('Recipe');
    return { mealsRemoved: meals?.n ?? 0 };
  });
}
