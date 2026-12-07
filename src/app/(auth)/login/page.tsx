import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;
  return (
    <>
      <AuthForm mode="login" next={typeof next === 'string' ? next : null} />
      <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
        Demo account: <strong>demo@forkcast.app</strong> / <strong>forkcast-demo</strong>
      </p>
    </>
  );
}
