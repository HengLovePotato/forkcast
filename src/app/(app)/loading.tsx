export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse space-y-4">
      <div className="h-9 w-48 rounded-lg bg-surface-2" />
      <div className="h-32 rounded-2xl bg-surface-2" />
      <div className="h-32 rounded-2xl bg-surface-2" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
