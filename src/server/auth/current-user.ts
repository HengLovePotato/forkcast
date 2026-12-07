import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { SESSION_COOKIE } from '../config';
import { getSessionUser, type PublicUser } from '../services/auth.service';

/**
 * The signed-in user for Server Components, read once per request.
 * Pages can't set cookies, so sliding renewal happens on API calls instead.
 */
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await getSessionUser(token, { renew: false });
  return session?.user ?? null;
});

export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}
