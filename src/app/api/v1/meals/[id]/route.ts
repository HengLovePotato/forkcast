import { mealUpdateSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as meals from '@/server/services/meal.service';

type Params = { id: string };

export const GET = authedRoute<Params>(async ({ params, user }) =>
  ok({ meal: await meals.getMeal(user.id, parseId(params.id)) }),
);

export const PATCH = authedRoute<Params>(async ({ req, params, user }) => {
  const id = parseId(params.id);
  const patch = await readJson(req, mealUpdateSchema);
  return ok({ meal: await meals.updateMeal(user.id, id, patch) });
});

export const DELETE = authedRoute<Params>(async ({ params, user }) => {
  await meals.deleteMeal(user.id, parseId(params.id));
  return null;
});
