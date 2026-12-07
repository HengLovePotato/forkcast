import { recipeInputSchema, recipeQuerySchema } from '@/lib/schemas';
import { authedRoute, ok, readJson, readQuery } from '@/server/http/handler';
import * as recipes from '@/server/services/recipe.service';

export const GET = authedRoute(async ({ req, user }) => {
  const q = readQuery(req, recipeQuerySchema);
  return ok({
    recipes: await recipes.listRecipes(user.id, { ...q, favorite: q.favorite === 'true' }),
  });
});

export const POST = authedRoute(async ({ req, user }) => {
  const input = await readJson(req, recipeInputSchema);
  return ok({ recipe: await recipes.createRecipe(user.id, input) }, 201);
});
