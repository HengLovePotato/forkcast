import { NextResponse } from 'next/server';
import { registerSchema } from '@/lib/schemas';
import { authLimiter } from '@/server/auth/limiter';
import { rateLimited } from '@/server/http/errors';
import { clientIp, publicRoute, readJson, setSessionCookie } from '@/server/http/handler';
import * as auth from '@/server/services/auth.service';

export const POST = publicRoute(async ({ req }) => {
  const input = await readJson(req, registerSchema);
  const wait = authLimiter.hit(`register:${clientIp(req)}`);
  if (wait) throw rateLimited(wait);
  const { user, session } = await auth.register(input, req.headers.get('user-agent'));
  const res = NextResponse.json({ user }, { status: 201 });
  setSessionCookie(res, session.token, session.expiresAt);
  return res;
});
