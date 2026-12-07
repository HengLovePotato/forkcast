import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { getCurrentUser } from '@/server/auth/current-user';

const FEATURES = [
  {
    title: 'Plan the week',
    body: 'Drop recipes onto breakfast, lunch and dinner. Set servings per meal — Tuesday for two, Saturday for six.',
  },
  {
    title: 'One smart list',
    body: 'Every planned meal, scaled and merged: 1 cup + 2 tbsp becomes one line, and what is already in your pantry is taken off.',
  },
  {
    title: 'A pantry that keeps up',
    body: 'Cooking a meal takes its ingredients out of stock; finishing a shop puts the groceries back in. Undo puts back exactly what was used.',
  },
];

export default async function Landing() {
  if (await getCurrentUser()) redirect('/today');
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2 font-serif text-xl font-semibold">
          <Logo /> Forkcast
        </span>
        <nav className="flex gap-2">
          <Link href="/login" className="btn-ghost">
            Sign in
          </Link>
          <Link href="/register" className="btn-primary">
            Create account
          </Link>
        </nav>
      </header>

      <section className="py-16 sm:py-24">
        <p className="chip border-accent/30 bg-accent-soft text-accent mb-4">
          Meal planning without the spreadsheet
        </p>
        <h1 className="max-w-3xl text-4xl leading-tight font-semibold sm:text-6xl">
          Know what&rsquo;s for dinner. Buy only what you need.
        </h1>
        <p className="text-muted mt-5 max-w-2xl text-lg">
          Forkcast turns your recipes into a weekly plan, scales them to the people at the table and
          builds one shopping list grouped by aisle — minus everything already in your cupboard.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className="btn-primary px-5 py-2.5 text-base">
            Start planning
          </Link>
          <Link href="/login" className="btn-secondary px-5 py-2.5 text-base">
            Try the demo
          </Link>
        </div>
        <p className="text-muted mt-3 text-sm">
          Demo: <code className="bg-surface-2 rounded px-1">demo@forkcast.app</code> /{' '}
          <code className="bg-surface-2 rounded px-1">forkcast-demo</code>
        </p>
      </section>

      <section className="grid gap-4 pb-16 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <article key={f.title} className="card">
            <h2 className="text-xl font-semibold">{f.title}</h2>
            <p className="text-muted mt-2 text-sm">{f.body}</p>
          </article>
        ))}
      </section>

      <footer className="border-line text-muted mt-auto border-t pt-4 text-xs">
        Open source under the MIT licence.
      </footer>
    </main>
  );
}
