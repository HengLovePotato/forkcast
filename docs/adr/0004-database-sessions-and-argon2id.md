# 4. Server-side sessions in PostgreSQL, argon2id password hashes

- Status: accepted
- Date: 2026-12-08

## Context and problem statement

Users sign in with email and password. Pages (Server Components) and API routes both need the
current user. We want sign-out and "sign out other devices" to take effect immediately, and a
leaked database dump must not let anyone sign in.

## Considered options

1. Stateless JWT in a cookie.
2. Encrypted cookie sessions (iron-session).
3. **Opaque random token in an HttpOnly cookie, SHA-256 hash stored in a `sessions` table.**
4. A hosted identity provider / Auth.js.

## Decision outcome

Chosen option: **3**, with passwords hashed using **argon2id** (`@node-rs/argon2`, 19 MiB, t=2,
p=1 — the OWASP baseline).

- Tokens are 32 random bytes; only their SHA-256 is stored, so a dump of `sessions` is useless.
- Cookie `fc_session`: `HttpOnly`, `SameSite=Lax`, `Secure` in production, sliding expiry
  (renewed on API calls when less than half of `SESSION_TTL_DAYS` is left).
- Logout deletes the row; changing the password deletes every other session for the user.
- Unknown emails are verified against a dummy hash so timing doesn't reveal which emails exist.
- Writes from browsers must carry an `Origin` matching the host (defence in depth on top of
  `SameSite=Lax`).
- Sign-in and sign-up are rate limited per IP (+ email) with a fixed window.

### Consequences

- Good: revocation is immediate and easy to test.
- Bad: one indexed lookup per request — negligible next to the page's own queries.
- Bad: the rate limiter lives in memory, so it is per process. Running several replicas needs a
  shared store (documented in [ARCHITECTURE.md](../ARCHITECTURE.md#known-limitations)).
