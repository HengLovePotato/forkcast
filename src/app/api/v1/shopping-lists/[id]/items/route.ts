import { listItemCreateSchema } from '@/lib/schemas';
import { authedRoute, parseId, ok, readJson } from '@/server/http/handler';
import * as shopping from '@/server/services/shopping.service';

type Params = { id: string };

export const POST = authedRoute<Params>(async ({ req, params, user }) => {
  const listId = parseId(params.id);
  const input = await readJson(req, listItemCreateSchema);
  return ok({ item: await shopping.addItem(user.id, listId, input) }, 201);
});
