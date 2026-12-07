import * as recipes from '@/app/api/v1/recipes/route';
import type { ApiClient } from './api';

export const pancakes = {
  title: 'Banana pancakes',
  description: 'Fluffy weekend pancakes',
  servings: 4,
  prepMinutes: 10,
  cookMinutes: 15,
  tags: ['Breakfast', 'sweet', 'breakfast'],
  instructions: 'Mash, whisk, fry.',
  ingredients: [
    { name: 'Plain flour', quantity: 2, unit: 'cup' },
    { name: 'Milk', quantity: 400, unit: 'ml' },
    { name: 'Eggs', quantity: 2, unit: 'pc' },
    { name: 'Banana', quantity: 2, unit: 'pc', note: 'very ripe' },
    { name: 'Salt', quantity: 1, unit: 'pinch' },
  ],
};

export const curry = {
  title: 'Chickpea curry',
  servings: 2,
  tags: ['dinner', 'vegan'],
  ingredients: [
    { name: 'Chickpeas', quantity: 1, unit: 'can' },
    { name: 'Coconut milk', quantity: 200, unit: 'ml' },
    { name: 'Onion', quantity: 1, unit: 'pc' },
    { name: 'Garlic', quantity: 3, unit: 'clove' },
    { name: 'Fresh coriander', quantity: null, unit: 'bunch' },
  ],
};

export async function createRecipe(client: ApiClient, body: Record<string, unknown> = pancakes) {
  const res = await client.post(recipes.POST, '/api/v1/recipes', { body });
  if (res.status !== 201) throw new Error(`create recipe failed: ${JSON.stringify(res.body)}`);
  return res.body.recipe as {
    id: string;
    ingredients: Array<{ ingredientId: string; name: string }>;
  };
}
