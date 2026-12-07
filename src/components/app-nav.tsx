'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import { Logo } from './logo';

const LINKS = [
  {
    href: '/today',
    label: 'Today',
    icon: 'M12 3v2m0 14v2m9-9h-2M5 12H3m15.364-6.364-1.414 1.414M7.05 16.95l-1.414 1.414m12.728 0-1.414-1.414M7.05 7.05 5.636 5.636M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  },
  {
    href: '/plan',
    label: 'Plan',
    icon: 'M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  },
  {
    href: '/recipes',
    label: 'Recipes',
    icon: 'M12 6.25c-1.5-1.4-4-2.25-7-2.25v14c3 0 5.5.85 7 2.25m0-14c1.5-1.4 4-2.25 7-2.25v14c-3 0-5.5.85-7 2.25m0-14v14',
  },
  {
    href: '/pantry',
    label: 'Pantry',
    icon: 'M5 4h14v16H5zM5 10h14M5 15h14M9 7h1M9 12.5h1M9 17.5h1',
  },
  {
    href: '/lists',
    label: 'Lists',
    icon: 'M9 6h11M9 12h11M9 18h11M4.5 6l.75.75L6.75 5M4.5 12l.75.75 1.5-1.75M4.5 18h2',
  },
];

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function AppNav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  async function signOut() {
    setSigningOut(true);
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/login');
    router.refresh();
  }

  return (
    <>
      <header className="border-line bg-bg/90 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href="/today" className="flex items-center gap-2 font-serif text-lg font-semibold">
            <Logo className="h-7 w-7" />
            Forkcast
          </Link>
          <nav aria-label="Main" className="ml-4 hidden gap-1 md:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active(l.href) ? 'page' : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  active(l.href)
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/settings"
              aria-current={active('/settings') ? 'page' : undefined}
              className="text-muted hover:bg-surface-2 hover:text-ink rounded-lg px-2.5 py-1.5 text-sm"
            >
              {userName}
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="btn-ghost px-2.5 py-1.5"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <nav
        aria-label="Main mobile"
        className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active(l.href) ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
              active(l.href) ? 'text-accent' : 'text-muted'
            }`}
          >
            <Icon d={l.icon} />
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
