import { mealTransitionSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as meals from '@/server/services/meal.service';

type Params = { id: string };

/** Cook, skip or restore a meal: { "to": "cooked" | "skipped" | "planned" }. */
export const POST = authedRoute<Params>(async ({ req, params, user }) => {
  const id = parseId(params.id);
  const { to } = await readJson(req, mealTransitionSchema);
  return ok({ meal: await meals.transitionMeal(user.id, id, to) });
});
