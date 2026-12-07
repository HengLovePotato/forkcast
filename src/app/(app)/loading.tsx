export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse space-y-4">
      <div className="bg-surface-2 h-9 w-48 rounded-lg" />
      <div className="bg-surface-2 h-32 rounded-2xl" />
      <div className="bg-surface-2 h-32 rounded-2xl" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
