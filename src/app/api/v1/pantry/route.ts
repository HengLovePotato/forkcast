import { pantryUpsertSchema } from '@/lib/schemas';
import { authedRoute, ok, readJson } from '@/server/http/handler';
import * as pantry from '@/server/services/pantry.service';

export const GET = authedRoute(async ({ user }) => ok({ items: await pantry.listPantry(user.id) }));

/** Set the stock of an ingredient by name (creates or replaces). */
export const PUT = authedRoute(async ({ req, user }) => {
  const input = await readJson(req, pantryUpsertSchema);
  return ok({ item: await pantry.upsertPantryItem(user.id, input) });
});
