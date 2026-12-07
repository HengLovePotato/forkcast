import { eq, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { getDb } from '@/server/db/client';
import { ingredients, users } from '@/server/db/schema';
import { signedInClient } from '../support/api';
import { createRecipe } from '../support/fixtures';

const countRows = async (table: string) =>
  Number((await getDb().execute(sql.raw(`select count(*)::int as n from ${table}`))).rows[0]!.n);

describe('database constraints', () => {
  it('deleting a user removes all of their data in one statement', async () => {
    const { client, user } = await signedInClient();
    await createRecipe(client);
    expect(await countRows('recipe_ingredients')).toBeGreaterThan(0);
    await getDb().delete(users).where(eq(users.id, user.id));
    for (const table of ['recipes', 'recipe_ingredients', 'ingredients', 'sessions']) {
      expect(await countRows(table), table).toBe(0);
    }
  });

  it('still refuses to delete an ingredient a recipe uses', async () => {
    const { client } = await signedInClient();
    const recipe = await createRecipe(client);
    await expect(
      getDb().delete(ingredients).where(eq(ingredients.id, recipe.ingredients[0]!.ingredientId)),
    ).rejects.toThrow();
  });

  it('enforces check constraints', async () => {
    const { user } = await signedInClient();
    await expect(
      getDb().update(users).set({ householdSize: 0 }).where(eq(users.id, user.id)),
    ).rejects.toThrow();
  });
});
