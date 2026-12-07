import { pantryUpdateSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as pantry from '@/server/services/pantry.service';

type Params = { id: string };

export const PATCH = authedRoute<Params>(async ({ req, params, user }) => {
  const id = parseId(params.id);
  const patch = await readJson(req, pantryUpdateSchema);
  return ok({ item: await pantry.updatePantryItem(user.id, id, patch) });
});

export const DELETE = authedRoute<Params>(async ({ params, user }) => {
  await pantry.deletePantryItem(user.id, parseId(params.id));
  return null;
});
