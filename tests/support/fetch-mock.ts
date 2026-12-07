import { vi } from 'vitest';

type Reply = { status?: number; body?: unknown };

/** Stub global fetch with queued JSON replies and record the requests. */
export function mockFetch(...replies: Reply[]) {
  const queue = [...replies];
  const fn = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => {
    const r = queue.shift() ?? { status: 200, body: {} };
    const status = r.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(r.body ?? {}), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return {
    fn,
    call(i: number) {
      const [url, init] = fn.mock.calls[i]!;
      return {
        url,
        method: init?.method,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      };
    },
  };
}
