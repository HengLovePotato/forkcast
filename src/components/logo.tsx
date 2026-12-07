export function Logo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="var(--accent)" />
      <path
        d="M22 14v14a6 6 0 0 0 4 5.66V50a2 2 0 0 0 4 0V33.66A6 6 0 0 0 34 28V14h-3v12h-2V14h-3v12h-2V14z"
        fill="var(--accent-ink)"
      />
      <path
        d="M42 14c-3 2-5 7-5 13 0 4 2 6 4 6.5V50a2 2 0 0 0 4 0V14z"
        fill="var(--accent-ink)"
        opacity=".9"
      />
    </svg>
  );
}
