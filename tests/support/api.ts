import { NextRequest, type NextResponse } from 'next/server';

type Handler<P> = (req: NextRequest, ctx: { params: Promise<P> }) => Promise<NextResponse>;

export interface ApiResult<T = any> {
  status: number;
  body: T;
  headers: Headers;
  setCookie: string | null;
}

interface CallOptions<P> {
  body?: unknown;
  params?: P;
  headers?: Record<string, string>;
  rawBody?: string;
}

/** Calls Next.js route handlers in-process with a cookie jar, like a browser would. */
export class ApiClient {
  cookie: string | null = null;

  async call<P = Record<string, string>>(
    handler: Handler<P>,
    method: string,
    path: string,
    opts: CallOptions<P> = {},
  ): Promise<ApiResult> {
    const headers = new Headers(opts.headers);
    if (opts.body !== undefined) headers.set('content-type', 'application/json');
    if (this.cookie) headers.set('cookie', this.cookie);
    const req = new NextRequest(new URL(path, 'http://localhost:3000'), {
      method,
      headers,
      body: opts.rawBody ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
    });
    const res = await handler(req, { params: Promise.resolve((opts.params ?? {}) as P) });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const [pair] = setCookie.split(';');
      const value = pair!.slice(pair!.indexOf('=') + 1);
      this.cookie = value ? pair! : null;
    }
    const text = await res.text();
    return {
      status: res.status,
      body: text ? JSON.parse(text) : null,
      headers: res.headers,
      setCookie,
    };
  }

  get = <P>(h: Handler<P>, path: string, opts?: CallOptions<P>) => this.call(h, 'GET', path, opts);
  post = <P>(h: Handler<P>, path: string, opts?: CallOptions<P>) =>
    this.call(h, 'POST', path, opts);
  put = <P>(h: Handler<P>, path: string, opts?: CallOptions<P>) => this.call(h, 'PUT', path, opts);
  patch = <P>(h: Handler<P>, path: string, opts?: CallOptions<P>) =>
    this.call(h, 'PATCH', path, opts);
  delete = <P>(h: Handler<P>, path: string, opts?: CallOptions<P>) =>
    this.call(h, 'DELETE', path, opts);
}

let counter = 0;

/** Register a fresh user and return a signed-in client. */
export async function signedInClient(over: Record<string, unknown> = {}) {
  const { POST } = await import('@/app/api/v1/auth/register/route');
  const client = new ApiClient();
  counter += 1;
  const res = await client.post(POST, '/api/v1/auth/register', {
    body: {
      name: `Cook ${counter}`,
      email: `cook${counter}-${Date.now()}@example.com`,
      password: 'correct-horse-battery',
      timeZone: 'Asia/Kuala_Lumpur',
      ...over,
    },
  });
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { client, user: res.body.user as { id: string; email: string } };
}
