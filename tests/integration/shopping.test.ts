import { describe, expect, it } from 'vitest';
import * as ingredientById from '@/app/api/v1/ingredients/[id]/route';
import * as mealStatus from '@/app/api/v1/meals/[id]/status/route';
import * as meals from '@/app/api/v1/meals/route';
import * as pantryById from '@/app/api/v1/pantry/[id]/route';
import * as pantry from '@/app/api/v1/pantry/route';
import * as listById from '@/app/api/v1/shopping-lists/[id]/route';
import * as complete from '@/app/api/v1/shopping-lists/[id]/complete/route';
import * as itemById from '@/app/api/v1/shopping-lists/[id]/items/[itemId]/route';
import * as items from '@/app/api/v1/shopping-lists/[id]/items/route';
import * as lists from '@/app/api/v1/shopping-lists/route';
import { type ApiClient, signedInClient } from '../support/api';
import { createRecipe, curry, pancakes } from '../support/fixtures';

type Item = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string;
  aisle: string;
  recipes: string[];
  checked: boolean;
};

async function plan(client: ApiClient) {
  const p = await createRecipe(client, pancakes);
  const c = await createRecipe(client, curry);
  const add = (recipeId: string, date: string, slot: string, servings: number) =>
    client.post(meals.POST, '/api/v1/meals', { body: { recipeId, date, slot, servings } });
  await add(p.id, '2026-12-08', 'breakfast', 2);
  await add(p.id, '2026-12-12', 'breakfast', 4);
  const curryMeal = (await add(c.id, '2026-12-09', 'dinner', 4)).body.meal;
  await add(c.id, '2026-12-20', 'dinner', 2); // outside the range
  return { p, c, curryMeal };
}

const generate = (
  client: ApiClient,
  body: Record<string, unknown> = { startDate: '2026-12-07', endDate: '2026-12-13' },
) => client.post(lists.POST, '/api/v1/shopping-lists', { body });

const byName = (list: { items: Item[] }) => Object.fromEntries(list.items.map((i) => [i.name, i]));

describe('pantry API', () => {
  it('upserts by ingredient name, updates and deletes', async () => {
    const { client } = await signedInClient();
    const first = await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Basmati rice', quantity: 2, unit: 'kg', bestBefore: '2027-03-01' },
    });
    expect(first.body.item).toMatchObject({
      name: 'Basmati rice',
      quantity: 2,
      unit: 'kg',
      aisle: 'pantry',
    });
    const again = await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'basmati RICE', quantity: 500, unit: 'g' },
    });
    expect(again.body.item.id).toBe(first.body.item.id);
    expect(again.body.item).toMatchObject({ quantity: 500, unit: 'g', bestBefore: null });
    const id = first.body.item.id;
    const patched = await client.patch(pantryById.PATCH, `/api/v1/pantry/${id}`, {
      params: { id },
      body: { quantity: 750 },
    });
    expect(patched.body.item.quantity).toBe(750);
    expect(
      (await client.delete(pantryById.DELETE, `/api/v1/pantry/${id}`, { params: { id } })).status,
    ).toBe(204);
    expect((await client.get(pantry.GET, '/api/v1/pantry')).body.items).toEqual([]);
  });

  it('keeps pantries private', async () => {
    const { client: alice } = await signedInClient();
    const { client: bob } = await signedInClient();
    const { body } = await alice.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Eggs', quantity: 6, unit: 'pc' },
    });
    const id = body.item.id;
    expect(
      (
        await bob.patch(pantryById.PATCH, `/api/v1/pantry/${id}`, {
          params: { id },
          body: { quantity: 0 },
        })
      ).status,
    ).toBe(404);
    expect((await bob.get(pantry.GET, '/api/v1/pantry')).body.items).toEqual([]);
  });
});

describe('shopping lists API', () => {
  it('generates a merged, scaled, pantry-aware list for the planned meals in range', async () => {
    const { client } = await signedInClient();
    await plan(client);
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Milk', quantity: 1, unit: 'l' },
    });
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Eggs', quantity: 1, unit: 'pc' },
    });

    const res = await generate(client);
    expect(res.status).toBe(201);
    const list = res.body.list;
    expect(list.name).toBe('Groceries · 7 – 13 Dec 2026');
    expect(list.summary.mealCount).toBe(3);
    const items = byName(list);
    // Pancakes 2 + 4 servings of a 4-serving recipe = 1.5× the recipe.
    expect(items['Plain flour']).toMatchObject({ quantity: 3, unit: 'cup', aisle: 'pantry' });
    expect(items['Eggs']).toMatchObject({ quantity: 2, unit: 'pc' }); // 3 needed − 1 in pantry
    expect(items['Banana']).toMatchObject({ quantity: 3, recipes: ['Banana pancakes'] });
    // Curry for 4 = 2× a 2-serving recipe.
    expect(items['Chickpeas']).toMatchObject({ quantity: 2, unit: 'can' });
    expect(items['Garlic']).toMatchObject({ quantity: 6, unit: 'clove' });
    expect(items['Fresh coriander']).toMatchObject({ quantity: null });
    // Milk is fully covered by the pantry (600 ml of 1 l).
    expect(items['Milk']).toBeUndefined();
    expect(list.summary.coveredByPantry).toEqual([{ name: 'Milk', quantity: 600, unit: 'ml' }]);
    // Sorted by aisle: produce first.
    expect(list.items[0].aisle).toBe('produce');
  });

  it('skips staples and meals that are no longer planned', async () => {
    const { client } = await signedInClient();
    const { p, curryMeal } = await plan(client);
    const salt = p.ingredients.find((i) => i.name === 'Salt')!;
    await client.patch(ingredientById.PATCH, `/api/v1/ingredients/${salt.ingredientId}`, {
      params: { id: salt.ingredientId },
      body: { isStaple: true },
    });
    await client.post(mealStatus.POST, `/api/v1/meals/${curryMeal.id}/status`, {
      params: { id: curryMeal.id },
      body: { to: 'skipped' },
    });
    const list = (await generate(client)).body.list;
    expect(list.summary.staplesSkipped).toEqual(['Salt']);
    expect(list.summary.mealCount).toBe(2);
    expect(byName(list)['Chickpeas']).toBeUndefined();
  });

  it('creates an empty list when nothing is planned, and accepts a custom name', async () => {
    const { client } = await signedInClient();
    const res = await generate(client, {
      name: 'Party',
      startDate: '2026-12-24',
      endDate: '2026-12-26',
    });
    expect(res.body.list).toMatchObject({ name: 'Party', items: [], summary: { mealCount: 0 } });
    expect(
      (await generate(client, { startDate: '2026-12-01', endDate: '2027-01-15' })).status,
    ).toBe(422);
  });

  it('checks off items, adds manual ones and restocks the pantry on completion', async () => {
    const { client } = await signedInClient();
    await plan(client);
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Plain flour', quantity: 500, unit: 'g' },
    });
    const list = (await generate(client)).body.list;
    const id = list.id;
    const items_ = byName(list);

    const manual = await client.post(items.POST, `/api/v1/shopping-lists/${id}/items`, {
      params: { id },
      body: { name: 'Paper towels', quantity: 2, unit: 'pack' },
    });
    expect(manual.status).toBe(201);
    expect(manual.body.item).toMatchObject({ source: 'manual', aisle: 'household' });

    for (const name of ['Banana', 'Chickpeas', 'Plain flour', 'Fresh coriander']) {
      const itemId = items_[name]!.id;
      const res = await client.patch(
        itemById.PATCH,
        `/api/v1/shopping-lists/${id}/items/${itemId}`,
        {
          params: { id, itemId },
          body: { checked: true },
        },
      );
      expect(res.body.item.checked).toBe(true);
    }
    const garlic = items_['Garlic']!.id;
    expect(
      (
        await client.delete(itemById.DELETE, `/api/v1/shopping-lists/${id}/items/${garlic}`, {
          params: { id, itemId: garlic },
        })
      ).status,
    ).toBe(204);

    const overview = await client.get(lists.GET, '/api/v1/shopping-lists');
    expect(overview.body.lists[0]).toMatchObject({ checkedCount: 4, status: 'active' });

    const done = await client.post(complete.POST, `/api/v1/shopping-lists/${id}/complete`, {
      params: { id },
    });
    expect(done.status).toBe(200);
    expect(done.body.restocked).toBe(2); // Banana, Chickpeas (new rows)
    // Flour was bought in cups but stocked in grams; coriander has no amount.
    expect(done.body.notRestocked.sort()).toEqual(['Fresh coriander', 'Plain flour']);
    expect(done.body.list.status).toBe('completed');

    const stock = (await client.get(pantry.GET, '/api/v1/pantry')).body.items;
    expect(
      stock
        .map(
          (s: { name: string; quantity: number; unit: string }) =>
            `${s.name} ${s.quantity} ${s.unit}`,
        )
        .sort(),
    ).toEqual(['Banana 3 pc', 'Chickpeas 2 can', 'Plain flour 500 g']);

    // Completed lists are read-only.
    const again = await client.post(complete.POST, `/api/v1/shopping-lists/${id}/complete`, {
      params: { id },
    });
    expect(again.status).toBe(409);
    const add = await client.post(items.POST, `/api/v1/shopping-lists/${id}/items`, {
      params: { id },
      body: { name: 'Tea' },
    });
    expect(add.status).toBe(409);
  });

  it('adds to compatible existing stock on completion', async () => {
    const { client } = await signedInClient();
    await plan(client);
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Coconut milk', quantity: 100, unit: 'ml' },
    });
    const list = (await generate(client)).body.list;
    const coco = byName(list)['Coconut milk']!; // 400 needed − 100 = 300 ml
    expect(coco).toMatchObject({ quantity: 300, unit: 'ml' });
    await client.patch(itemById.PATCH, `/api/v1/shopping-lists/${list.id}/items/${coco.id}`, {
      params: { id: list.id, itemId: coco.id },
      body: { checked: true, quantity: 400 },
    });
    await client.post(complete.POST, `/api/v1/shopping-lists/${list.id}/complete`, {
      params: { id: list.id },
    });
    const stock = (await client.get(pantry.GET, '/api/v1/pantry')).body.items;
    expect(stock[0]).toMatchObject({ name: 'Coconut milk', quantity: 500, unit: 'ml' });
  });

  it('keeps lists private and deletes them', async () => {
    const { client: alice } = await signedInClient();
    const { client: bob } = await signedInClient();
    const list = (await generate(alice)).body.list;
    expect(
      (
        await bob.get(listById.GET, `/api/v1/shopping-lists/${list.id}`, {
          params: { id: list.id },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await bob.post(complete.POST, `/api/v1/shopping-lists/${list.id}/complete`, {
          params: { id: list.id },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await alice.delete(listById.DELETE, `/api/v1/shopping-lists/${list.id}`, {
          params: { id: list.id },
        })
      ).status,
    ).toBe(204);
    expect((await alice.get(lists.GET, '/api/v1/shopping-lists')).body.lists).toEqual([]);
  });
});
