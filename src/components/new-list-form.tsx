'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api-client';

export function NewListForm({ startDate, endDate }: { startDate: string; endDate: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const { list } = await api<{ list: { id: string } }>('/shopping-lists', {
        method: 'POST',
        body: {
          name: String(d.get('name') ?? '') || undefined,
          startDate: String(d.get('startDate')),
          endDate: String(d.get('endDate')),
        },
      });
      router.push(`/lists/${list.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="card grid gap-2 sm:grid-cols-[1fr_10rem_10rem_auto] sm:items-end"
      aria-label="New shopping list"
    >
      <div>
        <label htmlFor="list-name" className="label">
          Name <span className="font-normal normal-case">(optional)</span>
        </label>
        <input
          id="list-name"
          name="name"
          className="input"
          maxLength={80}
          placeholder="Groceries · this week"
        />
      </div>
      <div>
        <label htmlFor="list-start" className="label">
          From
        </label>
        <input
          id="list-start"
          name="startDate"
          type="date"
          className="input"
          defaultValue={startDate}
          required
        />
      </div>
      <div>
        <label htmlFor="list-end" className="label">
          To
        </label>
        <input
          id="list-end"
          name="endDate"
          type="date"
          className="input"
          defaultValue={endDate}
          required
        />
      </div>
      <button className="btn-primary" disabled={busy}>
        {busy ? 'Building…' : 'Build list'}
      </button>
      {error ? <p className="text-danger text-xs sm:col-span-4">{error}</p> : null}
      <p className="text-muted text-xs sm:col-span-4">
        Includes every meal still planned in those days, scaled to its servings, minus what the
        pantry already holds.
      </p>
    </form>
  );
}
