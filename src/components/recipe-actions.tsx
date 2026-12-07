'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api-client';
import { ConfirmButton } from './confirm-button';

export function FavoriteToggle({ id, isFavorite }: { id: string; isFavorite: boolean }) {
  const router = useRouter();
  const [fav, setFav] = useState(isFavorite);
  return (
    <button
      type="button"
      aria-pressed={fav}
      className={`btn-secondary ${fav ? 'text-accent' : ''}`}
      onClick={async () => {
        setFav(!fav);
        try {
          await api(`/recipes/${id}`, { method: 'PATCH', body: { isFavorite: !fav } });
          router.refresh();
        } catch {
          setFav(fav);
        }
      }}
    >
      {fav ? '★ Favourite' : '☆ Favourite'}
    </button>
  );
}

export function DeleteRecipeButton({ id, plannedCount }: { id: string; plannedCount: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <ConfirmButton
        label="Delete"
        question={
          plannedCount
            ? `Also removes ${plannedCount} meal(s) from your plan.`
            : 'Delete this recipe?'
        }
        onConfirm={async () => {
          try {
            await api(`/recipes/${id}`, { method: 'DELETE' });
            router.push('/recipes');
            router.refresh();
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      />
      {error ? <span className="text-danger text-xs">{error}</span> : null}
    </>
  );
}
