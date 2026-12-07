import { dateRangeQuerySchema, mealCreateSchema } from '@/lib/schemas';
import { authedRoute, ok, readJson, readQuery } from '@/server/http/handler';
import * as meals from '@/server/services/meal.service';

export const GET = authedRoute(async ({ req, user }) => {
  const { from, to } = readQuery(req, dateRangeQuerySchema);
  return ok({ meals: await meals.listMeals(user.id, from, to) });
});

export const POST = authedRoute(async ({ req, user }) => {
  const input = await readJson(req, mealCreateSchema);
  return ok({ meal: await meals.createMeal(user.id, input) }, 201);
});
