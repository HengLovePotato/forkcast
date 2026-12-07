import { listCreateSchema } from '@/lib/schemas';
import { authedRoute, ok, readJson } from '@/server/http/handler';
import * as shopping from '@/server/services/shopping.service';

export const GET = authedRoute(async ({ user }) =>
  ok({ lists: await shopping.listLists(user.id) }),
);

/** Generate a list from the planned meals between startDate and endDate. */
export const POST = authedRoute(async ({ req, user }) => {
  const input = await readJson(req, listCreateSchema);
  return ok({ list: await shopping.generateList(user.id, input) }, 201);
});
