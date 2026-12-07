import { authedRoute, parseId, ok } from '@/server/http/handler';
import * as shopping from '@/server/services/shopping.service';

type Params = { id: string };

export const GET = authedRoute<Params>(async ({ params, user }) =>
  ok({ list: await shopping.getList(user.id, parseId(params.id)) }),
);

export const DELETE = authedRoute<Params>(async ({ params, user }) => {
  await shopping.deleteList(user.id, parseId(params.id));
  return null;
});
