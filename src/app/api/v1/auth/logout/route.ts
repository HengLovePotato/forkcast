import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/server/config';
import { clearSessionCookie, publicRoute } from '@/server/http/handler';
import * as auth from '@/server/services/auth.service';

export const POST = publicRoute(async ({ req }) => {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await auth.logout(token);
  const res = new NextResponse(null, { status: 204 });
  clearSessionCookie(res);
  return res;
});
