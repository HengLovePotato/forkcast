import 'server-only';
import { and, asc, between, desc, eq, inArray, sql } from 'drizzle-orm';
import { type Aisle, aisleRank, guessAisle } from '@/domain/aisles';
import { addToStock } from '@/domain/pantry';
import { scaleQuantity } from '@/domain/scaling';
import { type IngredientNeed, buildShoppingPlan } from '@/domain/shopping';
import type { UnitCode } from '@/domain/units';
import { formatRange } from '@/domain/week';
import type { ListCreateInput, ListItemInput, ListItemPatch } from '@/lib/schemas';
import { type Executor, getDb } from '../db/client';
import {
  mealEntries,
  pantryItems,
  recipes,
  shoppingListItems,
  shoppingLists,
  type ShoppingList,
  type ShoppingListItem,
} from '../db/schema';
import { conflict, notFound } from '../http/errors';
import { findOrCreateIngredients, nameKey } from './ingredient.service';
import { loadRecipeLines } from './recipe.service';

export interface ListSummaryView extends ShoppingList {
  itemCount: number;
  checkedCount: number;
}

export interface ListDetail extends ShoppingList {
  items: ShoppingListItem[];
}

export interface CompleteResult {
  list: ListDetail;
  restocked: number;
  /** Bought items that could not be added to the pantry (no amount or incompatible unit). */
  notRestocked: string[];
}

function sortItems(items: ShoppingListItem[]): ShoppingListItem[] {
  return items.sort((a, b) => aisleRank(a.aisle) - aisleRank(b.aisle) || a.position - b.position);
}

/** Collect the scaled ingredient needs of every still-planned meal in the range. */
async function collectNeeds(tx: Executor, userId: string, from: string, to: string) {
  const meals = await tx
    .select({
      servings: mealEntries.servings,
      recipeId: recipes.id,
      title: recipes.title,
      recipeServings: recipes.servings,
    })
    .from(mealEntries)
    .innerJoin(recipes, eq(recipes.id, mealEntries.recipeId))
    .where(
      and(
        eq(mealEntries.userId, userId),
        eq(mealEntries.status, 'planned'),
        between(mealEntries.date, from, to),
      ),
    );
  const lines = await loadRecipeLines(tx, [...new Set(meals.map((m) => m.recipeId))]);
  const needs: IngredientNeed[] = [];
  for (const meal of meals) {
    for (const line of lines.get(meal.recipeId) ?? []) {
      needs.push({
        ingredientId: line.ingredientId,
        name: line.name,
        aisle: line.aisle,
        isStaple: line.isStaple,
        quantity: scaleQuantity(line.quantity, meal.recipeServings, meal.servings),
        unit: line.unit,
        recipeTitle: meal.title,
      });
    }
  }
  return { needs, mealCount: meals.length };
}

/**
 * Build a shopping list from the meal plan: every planned meal between the dates,
 * scaled to its servings, merged per ingredient, minus what the pantry already holds.
 */
export async function generateList(userId: string, input: ListCreateInput): Promise<ListDetail> {
  const id = await getDb().transaction(async (tx) => {
    const { needs, mealCount } = await collectNeeds(tx, userId, input.startDate, input.endDate);
    const ingredientIds = [...new Set(needs.map((n) => n.ingredientId))];
    const pantry = ingredientIds.length
      ? await tx
          .select({
            ingredientId: pantryItems.ingredientId,
            quantity: pantryItems.quantity,
            unit: pantryItems.unit,
          })
          .from(pantryItems)
          .where(
            and(eq(pantryItems.userId, userId), inArray(pantryItems.ingredientId, ingredientIds)),
          )
      : [];
    const plan = buildShoppingPlan(needs, pantry);
    const [list] = await tx
      .insert(shoppingLists)
      .values({
        userId,
        name: input.name?.trim() || `Groceries · ${formatRange(input.startDate, input.endDate)}`,
        startDate: input.startDate,
        endDate: input.endDate,
        summary: {
          mealCount,
          coveredByPantry: plan.coveredByPantry.map(({ name, quantity, unit }) => ({
            name,
            quantity,
            unit,
          })),
          staplesSkipped: plan.staplesSkipped,
        },
      })
      .returning({ id: shoppingLists.id });
    if (plan.items.length > 0) {
      await tx.insert(shoppingListItems).values(
        plan.items.map((item, position) => ({
          listId: list!.id,
          ingredientId: item.ingredientId,
          name: item.name,
          aisle: item.aisle,
          quantity: item.quantity,
          unit: item.unit,
          recipes: item.recipes,
          source: 'generated' as const,
          position,
        })),
      );
    }
    return list!.id;
  });
  return getList(userId, id);
}

export async function listLists(userId: string): Promise<ListSummaryView[]> {
  const rows = await getDb()
    .select({
      list: shoppingLists,
      itemCount: sql<number>`count(${shoppingListItems.id})::int`,
      checkedCount: sql<number>`count(${shoppingListItems.id}) filter (where ${shoppingListItems.checked})::int`,
    })
    .from(shoppingLists)
    .leftJoin(shoppingListItems, eq(shoppingListItems.listId, shoppingLists.id))
    .where(eq(shoppingLists.userId, userId))
    .groupBy(shoppingLists.id)
    .orderBy(asc(shoppingLists.status), desc(shoppingLists.createdAt));
  return rows.map((r) => ({ ...r.list, itemCount: r.itemCount, checkedCount: r.checkedCount }));
}

async function ownedList(
  tx: Executor,
  userId: string,
  id: string,
  lock = false,
): Promise<ShoppingList> {
  const q = tx
    .select()
    .from(shoppingLists)
    .where(and(eq(shoppingLists.id, id), eq(shoppingLists.userId, userId)));
  const [list] = lock ? await q.for('update') : await q;
  if (!list) throw notFound('Shopping list');
  return list;
}

function assertActive(list: ShoppingList) {
  if (list.status !== 'active')
    throw conflict('This list is completed and can no longer be changed.');
}

export async function getList(userId: string, id: string): Promise<ListDetail> {
  const db = getDb();
  const list = await ownedList(db, userId, id);
  const items = await db.select().from(shoppingListItems).where(eq(shoppingListItems.listId, id));
  return { ...list, items: sortItems(items) };
}

export async function deleteList(userId: string, id: string): Promise<void> {
  const deleted = await getDb()
    .delete(shoppingLists)
    .where(and(eq(shoppingLists.id, id), eq(shoppingLists.userId, userId)))
    .returning({ id: shoppingLists.id });
  if (deleted.length === 0) throw notFound('Shopping list');
}

export async function addItem(
  userId: string,
  listId: string,
  input: ListItemInput,
): Promise<ShoppingListItem> {
  return getDb().transaction(async (tx) => {
    const list = await ownedList(tx, userId, listId, true);
    assertActive(list);
    const ing = (await findOrCreateIngredients(tx, userId, [input.name])).get(nameKey(input.name));
    const [{ next } = { next: 0 }] = await tx
      .select({ next: sql<number>`coalesce(max(${shoppingListItems.position}) + 1, 0)::int` })
      .from(shoppingListItems)
      .where(eq(shoppingListItems.listId, listId));
    const [item] = await tx
      .insert(shoppingListItems)
      .values({
        listId,
        ingredientId: ing?.id ?? null,
        name: ing?.name ?? input.name,
        aisle: (ing?.aisle ?? guessAisle(input.name)) as Aisle,
        quantity: input.quantity,
        unit: input.unit,
        source: 'manual',
        position: next,
      })
      .returning();
    return item!;
  });
}

async function ownedItem(tx: Executor, userId: string, listId: string, itemId: string) {
  const list = await ownedList(tx, userId, listId);
  const item = await tx.query.shoppingListItems.findFirst({
    where: and(eq(shoppingListItems.id, itemId), eq(shoppingListItems.listId, listId)),
  });
  if (!item) throw notFound('Item');
  return { list, item };
}

export async function updateItem(
  userId: string,
  listId: string,
  itemId: string,
  patch: ListItemPatch,
): Promise<ShoppingListItem> {
  const db = getDb();
  const { list } = await ownedItem(db, userId, listId, itemId);
  assertActive(list);
  const [item] = await db
    .update(shoppingListItems)
    .set(patch)
    .where(eq(shoppingListItems.id, itemId))
    .returning();
  return item!;
}

export async function deleteItem(userId: string, listId: string, itemId: string): Promise<void> {
  const db = getDb();
  const { list } = await ownedItem(db, userId, listId, itemId);
  assertActive(list);
  await db.delete(shoppingListItems).where(eq(shoppingListItems.id, itemId));
}

/**
 * Finish shopping: every checked item with an amount goes into the pantry (added to
 * existing stock when the units are compatible), and the list becomes read-only.
 */
export async function completeList(userId: string, id: string): Promise<CompleteResult> {
  const result = await getDb().transaction(async (tx) => {
    const list = await ownedList(tx, userId, id, true);
    assertActive(list);
    const bought = (
      await tx.select().from(shoppingListItems).where(eq(shoppingListItems.listId, id))
    ).filter((i) => i.checked);

    let restocked = 0;
    const notRestocked: string[] = [];
    for (const item of bought) {
      if (!item.ingredientId || item.quantity === null) {
        notRestocked.push(item.name);
        continue;
      }
      const [row] = await tx
        .select()
        .from(pantryItems)
        .where(and(eq(pantryItems.userId, userId), eq(pantryItems.ingredientId, item.ingredientId)))
        .for('update');
      if (!row) {
        await tx.insert(pantryItems).values({
          userId,
          ingredientId: item.ingredientId,
          quantity: item.quantity,
          unit: item.unit as UnitCode,
        });
        restocked += 1;
        continue;
      }
      const next = addToStock(row, { quantity: item.quantity, unit: item.unit });
      if (next === null) {
        notRestocked.push(item.name);
        continue;
      }
      await tx
        .update(pantryItems)
        .set({ quantity: next, updatedAt: new Date() })
        .where(eq(pantryItems.id, row.id));
      restocked += 1;
    }
    await tx
      .update(shoppingLists)
      .set({ status: 'completed', completedAt: new Date() })
      .where(eq(shoppingLists.id, id));
    return { restocked, notRestocked };
  });
  return { list: await getList(userId, id), ...result };
}
