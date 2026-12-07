import { ingredientUpdateSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as ingredients from '@/server/services/ingredient.service';

type Params = { id: string };

export const PATCH = authedRoute<Params>(async ({ req, params, user }) => {
  const id = parseId(params.id);
  const patch = await readJson(req, ingredientUpdateSchema);
  return ok({ ingredient: await ingredients.updateIngredient(user.id, id, patch) });
});

export const DELETE = authedRoute<Params>(async ({ params, user }) => {
  await ingredients.deleteIngredient(user.id, parseId(params.id));
  return null;
});
