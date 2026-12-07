import 'server-only';
import { and, eq, gt, ne } from 'drizzle-orm';
import type { LoginInput, RegisterInput, UpdateProfileInput } from '@/lib/schemas';
import { getDummyHash, hashPassword, verifyPassword } from '../auth/password';
import { hashToken, newSessionToken } from '../auth/tokens';
import { config } from '../config';
import { getDb } from '../db/client';
import { sessions, users, type User } from '../db/schema';
import { conflict, notFound, unauthenticated } from '../http/errors';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  householdSize: number;
  weekStartsOn: 0 | 1;
  timeZone: string;
  createdAt: Date;
}

export interface IssuedSession {
  token: string;
  expiresAt: Date;
}

export function toPublicUser(u: User): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    householdSize: u.householdSize,
    weekStartsOn: u.weekStartsOn === 0 ? 0 : 1,
    timeZone: u.timeZone,
    createdAt: u.createdAt,
  };
}

const DAY_MS = 86_400_000;

async function issueSession(userId: string, userAgent?: string | null): Promise<IssuedSession> {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * DAY_MS);
  await getDb()
    .insert(sessions)
    .values({
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: userAgent?.slice(0, 200) ?? null,
    });
  return { token, expiresAt };
}

export async function register(
  input: RegisterInput,
  userAgent?: string | null,
): Promise<{ user: PublicUser; session: IssuedSession }> {
  const db = getDb();
  const existing = await db.query.users.findFirst({ where: eq(users.email, input.email) });
  if (existing) throw conflict('An account with this email already exists.');
  const passwordHash = await hashPassword(input.password);
  const [user] = await db
    .insert(users)
    .values({
      email: input.email,
      name: input.name,
      passwordHash,
      timeZone: input.timeZone ?? 'UTC',
    })
    .onConflictDoNothing()
    .returning();
  if (!user) throw conflict('An account with this email already exists.');
  return { user: toPublicUser(user), session: await issueSession(user.id, userAgent) };
}

export async function login(
  input: LoginInput,
  userAgent?: string | null,
): Promise<{ user: PublicUser; session: IssuedSession }> {
  const user = await getDb().query.users.findFirst({ where: eq(users.email, input.email) });
  if (!user) {
    await verifyPassword(await getDummyHash(), input.password);
    throw unauthenticated('Email or password is incorrect.');
  }
  if (!(await verifyPassword(user.passwordHash, input.password))) {
    throw unauthenticated('Email or password is incorrect.');
  }
  return { user: toPublicUser(user), session: await issueSession(user.id, userAgent) };
}

export async function logout(token: string): Promise<void> {
  await getDb()
    .delete(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
}

export interface SessionLookup {
  user: PublicUser;
  sessionId: string;
  expiresAt: Date;
  /** Set when the session was extended and the cookie should be re-issued. */
  renewedUntil?: Date;
}

/**
 * Resolve a session token to its user. Sessions slide: when less than half of the
 * lifetime is left, the expiry is pushed out again.
 */
export async function getSessionUser(
  token: string | undefined,
  { renew = true } = {},
): Promise<SessionLookup | null> {
  if (!token || token.length > 200) return null;
  const db = getDb();
  const now = new Date();
  const rows = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const ttl = config.sessionTtlDays * DAY_MS;
  const result: SessionLookup = {
    user: toPublicUser(row.user),
    sessionId: row.session.id,
    expiresAt: row.session.expiresAt,
  };
  if (renew && row.session.expiresAt.getTime() - now.getTime() < ttl / 2) {
    const renewedUntil = new Date(now.getTime() + ttl);
    await db
      .update(sessions)
      .set({ expiresAt: renewedUntil })
      .where(eq(sessions.id, row.session.id));
    result.expiresAt = renewedUntil;
    result.renewedUntil = renewedUntil;
  }
  return result;
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<PublicUser> {
  const [user] = await getDb().update(users).set(input).where(eq(users.id, userId)).returning();
  if (!user) throw notFound('User');
  return toPublicUser(user);
}

/** Changing the password signs out every other device. */
export async function changePassword(
  userId: string,
  currentSessionId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const db = getDb();
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw notFound('User');
  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    throw unauthenticated('Current password is incorrect.');
  }
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
    await tx
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.id, currentSessionId)));
  });
}
