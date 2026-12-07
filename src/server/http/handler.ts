import 'server-only';
import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { config, SESSION_COOKIE } from '../config';
import { getSessionUser, type PublicUser } from '../services/auth.service';
import {
  AppError,
  badRequest,
  forbidden,
  notFound,
  unauthenticated,
  validationFailed,
} from './errors';

export interface AuthedContext<P> {
  req: NextRequest;
  params: P;
  user: PublicUser;
  sessionId: string;
  sessionToken: string;
}

export interface PublicContext<P> {
  req: NextRequest;
  params: P;
}

type RouteArgs<P> = { params: Promise<P> };
type Result = Response | { status?: number; body: unknown } | null;

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function setSessionCookie(res: NextResponse, token: string, expiresAt: Date) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: 0,
  });
}

/**
 * Reject cross-site writes. SameSite=Lax already keeps the cookie off most of them;
 * this also covers same-site subdomains and old browsers.
 */
function checkOrigin(req: NextRequest) {
  if (!UNSAFE.has(req.method)) return;
  const origin = req.headers.get('origin');
  if (!origin) return; // non-browser clients (curl, tests) don't send Origin
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw forbidden('Cross-site request blocked.');
  }
  if (originHost !== host) throw forbidden('Cross-site request blocked.');
}

function errorResponse(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const res = NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      { status: err.status },
    );
    if (err.code === 'RATE_LIMITED') {
      const retry = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
      if (retry) res.headers.set('Retry-After', String(retry));
    }
    return res;
  }
  if (err instanceof z.ZodError) {
    return errorResponse(validationFailed('Some fields are not valid.', z.flattenError(err)));
  }
  console.error('[api] unhandled error', err);
  return NextResponse.json(
    { error: { code: 'INTERNAL', message: 'Something went wrong on our side.' } },
    { status: 500 },
  );
}

function toResponse(result: Result): NextResponse {
  if (result === null) return new NextResponse(null, { status: 204 });
  if (result instanceof NextResponse) return result;
  if (result instanceof Response) return new NextResponse(result.body, result);
  return NextResponse.json(result.body, { status: result.status ?? 200 });
}

export function ok(body: unknown, status = 200): Result {
  return { status, body };
}

/** Parse and validate a JSON body. */
export async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest('Request body must be valid JSON.');
  }
  return schema.parse(raw);
}

export function readQuery<S extends z.ZodType>(req: NextRequest, schema: S): z.output<S> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

/** Wrap a route handler that needs no session. */
export function publicRoute<P = Record<string, never>>(
  fn: (ctx: PublicContext<P>) => Promise<Result>,
) {
  return async (req: NextRequest, args?: RouteArgs<P>): Promise<NextResponse> => {
    try {
      checkOrigin(req);
      const params = (args ? await args.params : {}) as P;
      return toResponse(await fn({ req, params }));
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Wrap a route handler that requires a signed-in user. */
export function authedRoute<P = Record<string, never>>(
  fn: (ctx: AuthedContext<P>) => Promise<Result>,
) {
  return async (req: NextRequest, args?: RouteArgs<P>): Promise<NextResponse> => {
    try {
      checkOrigin(req);
      const token = req.cookies.get(SESSION_COOKIE)?.value;
      const session = await getSessionUser(token);
      if (!session || !token) {
        const res = errorResponse(unauthenticated());
        if (token) clearSessionCookie(res);
        return res;
      }
      const params = (args ? await args.params : {}) as P;
      const res = toResponse(
        await fn({
          req,
          params,
          user: session.user,
          sessionId: session.sessionId,
          sessionToken: token,
        }),
      );
      if (session.renewedUntil && !res.cookies.get(SESSION_COOKIE)) {
        setSessionCookie(res, token, session.renewedUntil);
      }
      return res;
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local'
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Path ids that aren't UUIDs can't exist, so they answer 404 like any unknown id. */
export function parseId(value: string, what = 'Resource'): string {
  if (!UUID_RE.test(value)) throw notFound(what);
  return value.toLowerCase();
}
