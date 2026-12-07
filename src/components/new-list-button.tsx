'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api-client';

/** Generate a shopping list for a date range and open it. */
export function NewListButton({
  startDate,
  endDate,
  label = 'Make shopping list',
  className = 'btn-primary',
}: {
  startDate: string;
  endDate: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const { list } = await api<{ list: { id: string } }>('/shopping-lists', {
              method: 'POST',
              body: { startDate, endDate },
            });
            router.push(`/lists/${list.id}`);
          } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
          }
        }}
      >
        {busy ? 'Building list…' : label}
      </button>
      {error ? <span className="mt-1 text-xs text-danger">{error}</span> : null}
    </span>
  );
}
