import { listItemUpdateSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as shopping from '@/server/services/shopping.service';

type Params = { id: string; itemId: string };

export const PATCH = authedRoute<Params>(async ({ req, params, user }) => {
  const [listId, itemId] = [parseId(params.id), parseId(params.itemId)];
  const patch = await readJson(req, listItemUpdateSchema);
  return ok({ item: await shopping.updateItem(user.id, listId, itemId, patch) });
});

export const DELETE = authedRoute<Params>(async ({ params, user }) => {
  await shopping.deleteItem(user.id, parseId(params.id), parseId(params.itemId));
  return null;
});
