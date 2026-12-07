import 'server-only';
import { config } from '../config';
import { RateLimiter } from './rate-limit';

/** Shared limiter for sign-in and sign-up: N attempts per IP + email per 15 minutes. */
export const authLimiter = new RateLimiter(() => config.authRateLimit, 15 * 60 * 1000);
