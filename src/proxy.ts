import { type NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE = 'fc_session';
const APP_PATHS = ['/today', '/plan', '/recipes', '/pantry', '/lists', '/settings'];

/**
 * Optimistic redirect for signed-out visitors (cookie presence only). The real check
 * happens on the server in requireUser() and in every API route.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get(SESSION_COOKIE)?.value);
  if (!hasSession && APP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/today/:path*',
    '/plan/:path*',
    '/recipes/:path*',
    '/pantry/:path*',
    '/lists/:path*',
    '/settings/:path*',
  ],
};
