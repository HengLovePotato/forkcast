import { AppNav } from '@/components/app-nav';
import { requireUser } from '@/server/auth/current-user';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <AppNav userName={user.name} />
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:pb-12">{children}</main>
    </>
  );
}
