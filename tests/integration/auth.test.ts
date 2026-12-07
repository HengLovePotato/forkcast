import { describe, expect, it } from 'vitest';
import * as login from '@/app/api/v1/auth/login/route';
import * as logout from '@/app/api/v1/auth/logout/route';
import * as me from '@/app/api/v1/auth/me/route';
import * as password from '@/app/api/v1/auth/password/route';
import * as register from '@/app/api/v1/auth/register/route';
import { authLimiter } from '@/server/auth/limiter';
import { ApiClient, signedInClient } from '../support/api';

const creds = { name: 'Maya', email: 'Maya@Example.com', password: 'correct-horse-battery' };

describe('auth API', () => {
  it('registers, sets an HttpOnly session cookie and normalises the email', async () => {
    const client = new ApiClient();
    const res = await client.post(register.POST, '/api/v1/auth/register', { body: creds });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Maya',
      email: 'maya@example.com',
      householdSize: 2,
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.setCookie).toMatch(/fc_session=.+; Path=\/; Expires=.+; HttpOnly; SameSite=lax/i);

    const who = await client.get(me.GET, '/api/v1/auth/me');
    expect(who.status).toBe(200);
    expect(who.body.user.email).toBe('maya@example.com');
  });

  it('rejects duplicate emails with 409', async () => {
    const client = new ApiClient();
    await client.post(register.POST, '/api/v1/auth/register', { body: creds });
    const again = await new ApiClient().post(register.POST, '/api/v1/auth/register', {
      body: { ...creds, email: 'maya@example.com' },
    });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CONFLICT');
  });

  it('validates input with field errors', async () => {
    const res = await new ApiClient().post(register.POST, '/api/v1/auth/register', {
      body: { name: '', email: 'nope', password: 'short' },
    });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(res.body.error.details.fieldErrors).sort()).toEqual([
      'email',
      'name',
      'password',
    ]);
  });

  it('answers 400 for malformed JSON', async () => {
    const res = await new ApiClient().post(login.POST, '/api/v1/auth/login', {
      rawBody: '{not json',
      headers: { 'content-type': 'application/json' },
    });
    expect(res.status).toBe(400);
  });

  it('logs in with the right password only', async () => {
    await new ApiClient().post(register.POST, '/api/v1/auth/register', { body: creds });
    const bad = await new ApiClient().post(login.POST, '/api/v1/auth/login', {
      body: { email: creds.email, password: 'wrong-password' },
    });
    expect(bad.status).toBe(401);
    const unknown = await new ApiClient().post(login.POST, '/api/v1/auth/login', {
      body: { email: 'ghost@example.com', password: 'whatever-123' },
    });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);

    const client = new ApiClient();
    const good = await client.post(login.POST, '/api/v1/auth/login', { body: creds });
    expect(good.status).toBe(200);
    expect((await client.get(me.GET, '/api/v1/auth/me')).status).toBe(200);
  });

  it('rate-limits repeated sign-in attempts', async () => {
    process.env.AUTH_RATE_LIMIT = '3';
    try {
      const client = new ApiClient();
      const statuses: number[] = [];
      for (let i = 0; i < 4; i++) {
        const res = await client.post(login.POST, '/api/v1/auth/login', {
          body: { email: 'x@example.com', password: 'nope-nope' },
        });
        statuses.push(res.status);
        if (res.status === 429) expect(res.headers.get('retry-after')).toBeTruthy();
      }
      expect(statuses).toEqual([401, 401, 401, 429]);
    } finally {
      process.env.AUTH_RATE_LIMIT = '1000';
      authLimiter.reset();
    }
  });

  it('logs out and invalidates the session', async () => {
    const { client } = await signedInClient();
    const stolen = client.cookie;
    const out = await client.post(logout.POST, '/api/v1/auth/logout');
    expect(out.status).toBe(204);
    expect(out.setCookie).toMatch(/Max-Age=0/i);
    const replay = new ApiClient();
    replay.cookie = stolen;
    expect((await replay.get(me.GET, '/api/v1/auth/me')).status).toBe(401);
  });

  it('requires a session for protected routes', async () => {
    const res = await new ApiClient().get(me.GET, '/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('blocks cross-site writes by Origin', async () => {
    const { client } = await signedInClient();
    const res = await client.patch(me.PATCH, '/api/v1/auth/me', {
      body: { name: 'Evil' },
      headers: { origin: 'https://evil.example', host: 'localhost:3000' },
    });
    expect(res.status).toBe(403);
    const same = await client.patch(me.PATCH, '/api/v1/auth/me', {
      body: { name: 'Fine' },
      headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
    });
    expect(same.status).toBe(200);
  });

  it('updates the profile with validation', async () => {
    const { client } = await signedInClient();
    const res = await client.patch(me.PATCH, '/api/v1/auth/me', {
      body: { householdSize: 4, weekStartsOn: 0, timeZone: 'Europe/London' },
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      householdSize: 4,
      weekStartsOn: 0,
      timeZone: 'Europe/London',
    });
    const bad = await client.patch(me.PATCH, '/api/v1/auth/me', {
      body: { timeZone: 'Mars/Base' },
    });
    expect(bad.status).toBe(422);
  });

  it('changes the password and signs out other sessions', async () => {
    const { client, user } = await signedInClient();
    const other = new ApiClient();
    await other.post(login.POST, '/api/v1/auth/login', {
      body: { email: user.email, password: 'correct-horse-battery' },
    });
    const wrong = await client.post(password.POST, '/api/v1/auth/password', {
      body: { currentPassword: 'nope', newPassword: 'another-long-pass' },
    });
    expect(wrong.status).toBe(401);
    const changed = await client.post(password.POST, '/api/v1/auth/password', {
      body: { currentPassword: 'correct-horse-battery', newPassword: 'another-long-pass' },
    });
    expect(changed.status).toBe(204);
    expect((await client.get(me.GET, '/api/v1/auth/me')).status).toBe(200);
    expect((await other.get(me.GET, '/api/v1/auth/me')).status).toBe(401);
  });
});
