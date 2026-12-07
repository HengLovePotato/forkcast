import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-accent font-serif text-6xl">404</p>
      <h1 className="mt-2 text-2xl font-semibold">Nothing cooking here</h1>
      <p className="text-muted mt-2 text-sm">
        That page doesn&rsquo;t exist, or it isn&rsquo;t yours.
      </p>
      <Link href="/today" className="btn-primary mt-6">
        Back to today
      </Link>
    </main>
  );
}
