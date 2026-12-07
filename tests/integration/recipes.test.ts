import { describe, expect, it } from 'vitest';
import * as ingredientById from '@/app/api/v1/ingredients/[id]/route';
import * as ingredients from '@/app/api/v1/ingredients/route';
import * as recipeById from '@/app/api/v1/recipes/[id]/route';
import * as recipes from '@/app/api/v1/recipes/route';
import { signedInClient } from '../support/api';
import { createRecipe, curry, pancakes } from '../support/fixtures';

describe('recipes API', () => {
  it('creates a recipe with ordered ingredients, de-duplicated tags and guessed aisles', async () => {
    const { client } = await signedInClient();
    const res = await client.post(recipes.POST, '/api/v1/recipes', { body: pancakes });
    expect(res.status).toBe(201);
    const r = res.body.recipe;
    expect(r).toMatchObject({
      title: 'Banana pancakes',
      servings: 4,
      tags: ['breakfast', 'sweet'],
    });
    expect(r.ingredients.map((i: { name: string }) => i.name)).toEqual([
      'Plain flour',
      'Milk',
      'Eggs',
      'Banana',
      'Salt',
    ]);
    expect(r.ingredients.find((i: { name: string }) => i.name === 'Milk')).toMatchObject({
      quantity: 400,
      unit: 'ml',
      aisle: 'dairy_eggs',
    });
    expect(r.ingredients[3].note).toBe('very ripe');
  });

  it('reuses ingredients case-insensitively across recipes', async () => {
    const { client } = await signedInClient();
    await createRecipe(client);
    await createRecipe(client, {
      ...curry,
      ingredients: [...curry.ingredients, { name: '  MILK ', quantity: 1, unit: 'cup' }],
    });
    const list = await client.get(ingredients.GET, '/api/v1/ingredients?q=milk');
    expect(list.body.ingredients.map((i: { name: string }) => i.name)).toEqual([
      'Coconut milk',
      'Milk',
    ]);
    expect(list.body.ingredients.find((i: { name: string }) => i.name === 'Milk').recipeCount).toBe(
      2,
    );
  });

  it('lists with search, tag and favourite filters', async () => {
    const { client } = await signedInClient();
    await createRecipe(client);
    const c = await createRecipe(client, curry);
    await client.patch(recipeById.PATCH, `/api/v1/recipes/${c.id}`, {
      params: { id: c.id },
      body: { isFavorite: true },
    });

    const all = await client.get(recipes.GET, '/api/v1/recipes');
    expect(all.body.recipes.map((r: { title: string }) => r.title)).toEqual([
      'Chickpea curry',
      'Banana pancakes',
    ]);
    expect(all.body.recipes[1]).toMatchObject({ ingredientCount: 5, totalMinutes: 25 });

    expect((await client.get(recipes.GET, '/api/v1/recipes?q=fluffy')).body.recipes).toHaveLength(
      1,
    );
    expect((await client.get(recipes.GET, '/api/v1/recipes?tag=vegan')).body.recipes[0].title).toBe(
      'Chickpea curry',
    );
    expect(
      (await client.get(recipes.GET, '/api/v1/recipes?favorite=true')).body.recipes,
    ).toHaveLength(1);
    expect((await client.get(recipes.GET, '/api/v1/recipes?q=100%25')).body.recipes).toHaveLength(
      0,
    );
  });

  it('updates fields and replaces the ingredient list', async () => {
    const { client } = await signedInClient();
    const r = await createRecipe(client);
    const res = await client.patch(recipeById.PATCH, `/api/v1/recipes/${r.id}`, {
      params: { id: r.id },
      body: { servings: 2, ingredients: [{ name: 'Oats', quantity: 100, unit: 'g' }] },
    });
    expect(res.status).toBe(200);
    expect(res.body.recipe.servings).toBe(2);
    expect(res.body.recipe.ingredients).toHaveLength(1);
    expect(res.body.recipe.title).toBe('Banana pancakes');
  });

  it('validates recipes', async () => {
    const { client } = await signedInClient();
    const res = await client.post(recipes.POST, '/api/v1/recipes', {
      body: { title: '', servings: 0, ingredients: [{ name: 'x', quantity: -1, unit: 'bucket' }] },
    });
    expect(res.status).toBe(422);
    const fields = Object.keys(res.body.error.details.fieldErrors);
    expect(fields).toEqual(expect.arrayContaining(['title', 'servings', 'ingredients']));
  });

  it("hides other users' recipes behind 404", async () => {
    const { client: alice } = await signedInClient();
    const { client: bob } = await signedInClient();
    const r = await createRecipe(alice);
    const path = `/api/v1/recipes/${r.id}`;
    expect((await bob.get(recipeById.GET, path, { params: { id: r.id } })).status).toBe(404);
    expect(
      (await bob.patch(recipeById.PATCH, path, { params: { id: r.id }, body: { title: 'Mine' } }))
        .status,
    ).toBe(404);
    expect((await bob.delete(recipeById.DELETE, path, { params: { id: r.id } })).status).toBe(404);
    expect((await bob.get(recipes.GET, '/api/v1/recipes')).body.recipes).toEqual([]);
    expect((await alice.get(recipeById.GET, path, { params: { id: r.id } })).status).toBe(200);
  });

  it('answers 404 for malformed ids', async () => {
    const { client } = await signedInClient();
    const res = await client.get(recipeById.GET, '/api/v1/recipes/not-a-uuid', {
      params: { id: 'not-a-uuid' },
    });
    expect(res.status).toBe(404);
  });

  it('deletes a recipe', async () => {
    const { client } = await signedInClient();
    const r = await createRecipe(client);
    const res = await client.delete(recipeById.DELETE, `/api/v1/recipes/${r.id}`, {
      params: { id: r.id },
    });
    expect(res.body).toEqual({ mealsRemoved: 0 });
    expect(
      (await client.get(recipeById.GET, `/api/v1/recipes/${r.id}`, { params: { id: r.id } }))
        .status,
    ).toBe(404);
  });
});

describe('ingredients API', () => {
  it('updates aisle and staple flag, and refuses name clashes', async () => {
    const { client } = await signedInClient();
    const r = await createRecipe(client);
    const flour = r.ingredients.find((i) => i.name === 'Plain flour')!;
    const salt = r.ingredients.find((i) => i.name === 'Salt')!;
    const ok = await client.patch(
      ingredientById.PATCH,
      `/api/v1/ingredients/${salt.ingredientId}`,
      {
        params: { id: salt.ingredientId },
        body: { isStaple: true, aisle: 'spices' },
      },
    );
    expect(ok.body.ingredient).toMatchObject({ isStaple: true, aisle: 'spices' });
    const clash = await client.patch(
      ingredientById.PATCH,
      `/api/v1/ingredients/${flour.ingredientId}`,
      {
        params: { id: flour.ingredientId },
        body: { name: 'salt' },
      },
    );
    expect(clash.status).toBe(409);
  });

  it('only deletes ingredients no recipe uses', async () => {
    const { client } = await signedInClient();
    const r = await createRecipe(client);
    const eggs = r.ingredients.find((i) => i.name === 'Eggs')!;
    const used = await client.delete(
      ingredientById.DELETE,
      `/api/v1/ingredients/${eggs.ingredientId}`,
      {
        params: { id: eggs.ingredientId },
      },
    );
    expect(used.status).toBe(409);
    await client.patch(recipeById.PATCH, `/api/v1/recipes/${r.id}`, {
      params: { id: r.id },
      body: { ingredients: [{ name: 'Flour', quantity: 1, unit: 'cup' }] },
    });
    const free = await client.delete(
      ingredientById.DELETE,
      `/api/v1/ingredients/${eggs.ingredientId}`,
      {
        params: { id: eggs.ingredientId },
      },
    );
    expect(free.status).toBe(204);
  });
});
