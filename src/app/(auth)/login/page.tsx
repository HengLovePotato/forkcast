import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;
  return (
    <>
      <AuthForm mode="login" next={typeof next === 'string' ? next : null} />
      <p className="bg-surface-2 text-muted mt-4 rounded-lg px-3 py-2 text-xs">
        Demo account: <strong>demo@forkcast.app</strong> / <strong>forkcast-demo</strong>
      </p>
    </>
  );
}
