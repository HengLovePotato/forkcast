import { recipePatchSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as recipes from '@/server/services/recipe.service';

type Params = { id: string };

export const GET = authedRoute<Params>(async ({ params, user }) =>
  ok({ recipe: await recipes.getRecipe(user.id, parseId(params.id)) }),
);

export const PATCH = authedRoute<Params>(async ({ req, params, user }) => {
  const id = parseId(params.id);
  const patch = await readJson(req, recipePatchSchema);
  return ok({ recipe: await recipes.updateRecipe(user.id, id, patch) });
});

export const DELETE = authedRoute<Params>(async ({ params, user }) =>
  ok(await recipes.deleteRecipe(user.id, parseId(params.id))),
);
