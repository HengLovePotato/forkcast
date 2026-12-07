import { changePasswordSchema } from '@/lib/schemas';
import { authedRoute, readJson } from '@/server/http/handler';
import * as auth from '@/server/services/auth.service';

export const POST = authedRoute(async ({ req, user, sessionId }) => {
  const input = await readJson(req, changePasswordSchema);
  await auth.changePassword(user.id, sessionId, input.currentPassword, input.newPassword);
  return null;
});
