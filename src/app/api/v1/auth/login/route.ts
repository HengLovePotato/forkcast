import { NextResponse } from 'next/server';
import { loginSchema } from '@/lib/schemas';
import { authLimiter } from '@/server/auth/limiter';
import { rateLimited } from '@/server/http/errors';
import { clientIp, publicRoute, readJson, setSessionCookie } from '@/server/http/handler';
import * as auth from '@/server/services/auth.service';

export const POST = publicRoute(async ({ req }) => {
  const input = await readJson(req, loginSchema);
  const key = `login:${clientIp(req)}:${input.email}`;
  const wait = authLimiter.hit(key);
  if (wait) throw rateLimited(wait);
  const { user, session } = await auth.login(input, req.headers.get('user-agent'));
  authLimiter.reset(key);
  const res = NextResponse.json({ user });
  setSessionCookie(res, session.token, session.expiresAt);
  return res;
});
