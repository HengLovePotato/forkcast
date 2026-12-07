import { describe, expect, it } from 'vitest';
import * as mealById from '@/app/api/v1/meals/[id]/route';
import * as mealStatus from '@/app/api/v1/meals/[id]/status/route';
import * as meals from '@/app/api/v1/meals/route';
import * as pantryById from '@/app/api/v1/pantry/[id]/route';
import * as pantry from '@/app/api/v1/pantry/route';
import * as recipeById from '@/app/api/v1/recipes/[id]/route';
import { type ApiClient, signedInClient } from '../support/api';
import { createRecipe } from '../support/fixtures';

async function planPancakes(client: ApiClient, servings = 2, date = '2026-12-09') {
  const recipe = await createRecipe(client);
  const res = await client.post(meals.POST, '/api/v1/meals', {
    body: { recipeId: recipe.id, date, slot: 'breakfast', servings },
  });
  expect(res.status).toBe(201);
  return { recipe, meal: res.body.meal as { id: string } };
}

const pantryOf = async (client: ApiClient) =>
  Object.fromEntries(
    (await client.get(pantry.GET, '/api/v1/pantry')).body.items.map(
      (i: { name: string; quantity: number }) => [i.name, i.quantity],
    ),
  );

const transition = (client: ApiClient, id: string, to: string) =>
  client.post(mealStatus.POST, `/api/v1/meals/${id}/status`, { params: { id }, body: { to } });

describe('meals API', () => {
  it('plans meals and lists them by date range in slot order', async () => {
    const { client } = await signedInClient();
    const recipe = await createRecipe(client);
    for (const [date, slot] of [
      ['2026-12-10', 'dinner'],
      ['2026-12-09', 'dinner'],
      ['2026-12-09', 'breakfast'],
      ['2026-12-20', 'lunch'],
    ]) {
      await client.post(meals.POST, '/api/v1/meals', {
        body: { recipeId: recipe.id, date, slot, servings: 2 },
      });
    }
    const res = await client.get(meals.GET, '/api/v1/meals?from=2026-12-07&to=2026-12-13');
    expect(res.status).toBe(200);
    expect(
      res.body.meals.map((m: { date: string; slot: string }) => `${m.date} ${m.slot}`),
    ).toEqual(['2026-12-09 breakfast', '2026-12-09 dinner', '2026-12-10 dinner']);
    expect(res.body.meals[0].recipe).toMatchObject({ title: 'Banana pancakes', totalMinutes: 25 });
  });

  it('validates the range and the meal', async () => {
    const { client } = await signedInClient();
    expect(
      (await client.get(meals.GET, '/api/v1/meals?from=2026-12-10&to=2026-12-01')).status,
    ).toBe(422);
    expect(
      (await client.get(meals.GET, '/api/v1/meals?from=2026-01-01&to=2026-12-31')).status,
    ).toBe(422);
    const bad = await client.post(meals.POST, '/api/v1/meals', {
      body: { recipeId: crypto.randomUUID(), date: '2026-02-30', slot: 'brunch', servings: 0 },
    });
    expect(bad.status).toBe(422);
  });

  it("can't plan someone else's recipe", async () => {
    const { client: alice } = await signedInClient();
    const { client: bob } = await signedInClient();
    const recipe = await createRecipe(alice);
    const res = await bob.post(meals.POST, '/api/v1/meals', {
      body: { recipeId: recipe.id, date: '2026-12-09', slot: 'lunch', servings: 1 },
    });
    expect(res.status).toBe(404);
  });

  it('cooking deducts scaled ingredients from the pantry and undo restores them', async () => {
    const { client } = await signedInClient();
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Milk', quantity: 1, unit: 'l' },
    });
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'eggs', quantity: 6, unit: 'pc' },
    });
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Banana', quantity: 0.5, unit: 'pc' },
    });
    // Pancakes serve 4; cooking 2 servings uses 200 ml milk, 1 egg and 1 banana.
    const { meal } = await planPancakes(client, 2);

    const cooked = await transition(client, meal.id, 'cooked');
    expect(cooked.status).toBe(200);
    expect(cooked.body.meal.status).toBe('cooked');
    expect(cooked.body.meal.cookedAt).toBeTruthy();
    expect(await pantryOf(client)).toEqual({ Milk: 0.8, eggs: 5, Banana: 0 });

    const undone = await transition(client, meal.id, 'planned');
    expect(undone.body.meal).toMatchObject({
      status: 'planned',
      cookedAt: null,
      pantryDeductions: [],
    });
    expect(await pantryOf(client)).toEqual({ Milk: 1, eggs: 6, Banana: 0.5 });
  });

  it('restores stock even if the pantry row was deleted after cooking', async () => {
    const { client } = await signedInClient();
    const put = await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Milk', quantity: 500, unit: 'ml' },
    });
    const { meal } = await planPancakes(client, 4);
    await transition(client, meal.id, 'cooked');
    await client.delete(pantryById.DELETE, `/api/v1/pantry/${put.body.item.id}`, {
      params: { id: put.body.item.id },
    });
    await transition(client, meal.id, 'planned');
    expect(await pantryOf(client)).toEqual({ Milk: 400 });
  });

  it('enforces the status machine', async () => {
    const { client } = await signedInClient();
    const { meal } = await planPancakes(client);
    expect((await transition(client, meal.id, 'planned')).status).toBe(409);
    expect((await transition(client, meal.id, 'skipped')).body.meal.status).toBe('skipped');
    const res = await transition(client, meal.id, 'cooked');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
    expect((await transition(client, meal.id, 'planned')).body.meal.status).toBe('planned');
    expect((await transition(client, meal.id, 'cooked')).status).toBe(200);
    expect((await transition(client, meal.id, 'cooked')).status).toBe(409);
  });

  it('cooks only once under concurrent requests', async () => {
    const { client } = await signedInClient();
    await client.put(pantry.PUT, '/api/v1/pantry', {
      body: { name: 'Eggs', quantity: 10, unit: 'pc' },
    });
    const { meal } = await planPancakes(client, 4);
    const results = await Promise.all([1, 2, 3].map(() => transition(client, meal.id, 'cooked')));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await pantryOf(client)).toEqual({ Eggs: 8 });
  });

  it('edits planned meals but not the servings of a cooked one', async () => {
    const { client } = await signedInClient();
    const { meal } = await planPancakes(client);
    const path = `/api/v1/meals/${meal.id}`;
    const moved = await client.patch(mealById.PATCH, path, {
      params: { id: meal.id },
      body: { date: '2026-12-11', slot: 'dinner', servings: 3, note: 'with berries' },
    });
    expect(moved.body.meal).toMatchObject({
      date: '2026-12-11',
      slot: 'dinner',
      servings: 3,
      note: 'with berries',
    });
    await transition(client, meal.id, 'cooked');
    const blocked = await client.patch(mealById.PATCH, path, {
      params: { id: meal.id },
      body: { servings: 5 },
    });
    expect(blocked.status).toBe(409);
    const note = await client.patch(mealById.PATCH, path, {
      params: { id: meal.id },
      body: { note: 'yum' },
    });
    expect(note.status).toBe(200);
  });

  it('removes meals, and deleting a recipe removes its meals', async () => {
    const { client } = await signedInClient();
    const { recipe, meal } = await planPancakes(client);
    await client.post(meals.POST, '/api/v1/meals', {
      body: { recipeId: recipe.id, date: '2026-12-12', slot: 'lunch', servings: 1 },
    });
    expect(
      (
        await client.delete(mealById.DELETE, `/api/v1/meals/${meal.id}`, {
          params: { id: meal.id },
        })
      ).status,
    ).toBe(204);
    const del = await client.delete(recipeById.DELETE, `/api/v1/recipes/${recipe.id}`, {
      params: { id: recipe.id },
    });
    expect(del.body).toEqual({ mealsRemoved: 1 });
    expect(
      (await client.get(meals.GET, '/api/v1/meals?from=2026-12-01&to=2026-12-31')).body.meals,
    ).toEqual([]);
  });
});
