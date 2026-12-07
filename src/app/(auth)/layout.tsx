import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { getCurrentUser } from '@/server/auth/current-user';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect('/today');
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2 font-serif text-2xl font-semibold">
        <Logo className="h-9 w-9" /> Forkcast
      </Link>
      <div className="card w-full max-w-sm">{children}</div>
    </main>
  );
}
