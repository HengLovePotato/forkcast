import { authedRoute, parseId, ok } from '@/server/http/handler';
import * as shopping from '@/server/services/shopping.service';

type Params = { id: string };

/** Mark shopping done: checked items with an amount are added to the pantry. */
export const POST = authedRoute<Params>(async ({ params, user }) =>
  ok(await shopping.completeList(user.id, parseId(params.id))),
);
