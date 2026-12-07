import { z } from 'zod';
import { authedRoute, ok, readQuery } from '@/server/http/handler';
import * as ingredients from '@/server/services/ingredient.service';

const query = z.object({ q: z.string().trim().max(80).optional() });

export const GET = authedRoute(async ({ req, user }) =>
  ok({ ingredients: await ingredients.listIngredients(user.id, readQuery(req, query).q) }),
);
