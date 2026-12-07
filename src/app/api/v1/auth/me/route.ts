import { updateProfileSchema } from '@/lib/schemas';
import { authedRoute, ok, readJson } from '@/server/http/handler';
import * as auth from '@/server/services/auth.service';

export const GET = authedRoute(async ({ user }) => ok({ user }));

export const PATCH = authedRoute(async ({ req, user }) => {
  const input = await readJson(req, updateProfileSchema);
  return ok({ user: await auth.updateProfile(user.id, input) });
});
