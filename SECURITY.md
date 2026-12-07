# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |

## Reporting a vulnerability

Please **don't open a public issue**. Use GitHub's
[private vulnerability reporting](https://github.com/YOUR-USERNAME/forkcast/security/advisories/new)
and include:

- what is affected and how to reproduce it,
- the impact you expect (data exposure, account takeover…),
- any suggested fix.

You can expect an acknowledgement within a few days and a fix or mitigation plan once the issue
is confirmed. We'll credit you in the release notes unless you'd rather stay anonymous.

## How Forkcast protects data

- Passwords: argon2id (19 MiB memory, 2 iterations). Unknown emails take the same path as wrong
  passwords, so sign-in doesn't reveal which accounts exist.
- Sessions: 256-bit random tokens in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production);
  only SHA-256 hashes are stored. Logout and password changes revoke sessions immediately.
- Authorization: every query filters by the signed-in user; other users' ids answer 404.
- CSRF: `SameSite=Lax` plus an `Origin` check on all writes.
- Input: zod validation on every request; parameterised SQL through Drizzle.
- Rate limiting on sign-in and sign-up; security headers on every response.

## Running it safely

- Serve it over HTTPS and keep `COOKIE_SECURE=auto` or `true`.
- Change the example database password and don't expose PostgreSQL publicly.
- Set `SEED_DEMO=false` in production so the demo accounts (with public passwords) aren't created.
- Keep dependencies current; Dependabot opens weekly update PRs.
