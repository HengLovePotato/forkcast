import 'server-only';

function intFromEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max} (got "${raw}")`);
  }
  return n;
}

export const config = {
  get sessionTtlDays() {
    return intFromEnv('SESSION_TTL_DAYS', 30, 1, 365);
  },
  get cookieSecure() {
    const v = (process.env.COOKIE_SECURE ?? 'auto').toLowerCase();
    if (v === 'true') return true;
    if (v === 'false') return false;
    return process.env.NODE_ENV === 'production';
  },
  get authRateLimit() {
    return intFromEnv('AUTH_RATE_LIMIT', 10, 1, 10_000);
  },
};

export const SESSION_COOKIE = 'fc_session';
