'use client';

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted mt-2 text-sm">The page could not be loaded. Your data is safe.</p>
      <button type="button" className="btn-primary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
