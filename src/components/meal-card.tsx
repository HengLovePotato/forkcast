'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { type MealSlot, type MealStatus, SLOT_LABELS } from '@/domain/meal-status';
import { api, errorMessage } from '@/lib/api-client';
import { formatMinutes } from '@/lib/format';
import { StatusBadge } from './ui';

export interface MealCardData {
  id: string;
  slot: MealSlot;
  servings: number;
  status: MealStatus;
  note: string;
  recipe: { id: string; title: string; totalMinutes: number | null };
}

/** One planned meal with its lifecycle actions (cook, skip, undo, remove). */
export function MealCard({ meal, compact = false }: { meal: MealCardData; compact?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      startTransition(() => router.refresh());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const move = (to: MealStatus) =>
    run(() => api(`/meals/${meal.id}/status`, { method: 'POST', body: { to } }));
  const remove = () => run(() => api(`/meals/${meal.id}`, { method: 'DELETE' }));
  const disabled = busy || pending;

  return (
    <article
      data-testid="meal-card"
      aria-label={`${SLOT_LABELS[meal.slot]}: ${meal.recipe.title}`}
      className={`border-line bg-surface rounded-xl border ${compact ? 'p-2.5' : 'p-3'} ${
        meal.status === 'skipped' ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted text-[11px] font-semibold tracking-wide uppercase">
          {SLOT_LABELS[meal.slot]}
        </p>
        {meal.status !== 'planned' ? <StatusBadge status={meal.status} /> : null}
      </div>
      <Link
        href={`/recipes/${meal.recipe.id}?servings=${meal.servings}`}
        className={`hover:text-accent mt-0.5 block font-medium ${meal.status === 'skipped' ? 'line-through' : ''} ${
          compact ? 'text-sm leading-snug' : ''
        }`}
      >
        {meal.recipe.title}
      </Link>
      <p className="text-muted mt-0.5 text-xs">
        {meal.servings} serving{meal.servings === 1 ? '' : 's'}
        {meal.recipe.totalMinutes ? ` · ${formatMinutes(meal.recipe.totalMinutes)}` : ''}
      </p>
      {meal.note ? <p className="text-ink/80 mt-1 text-xs italic">{meal.note}</p> : null}
      <div className="mt-2 flex flex-wrap gap-1">
        {meal.status === 'planned' ? (
          <>
            <button
              type="button"
              className="btn-secondary px-2 py-1 text-xs"
              disabled={disabled}
              onClick={() => move('cooked')}
            >
              Cooked
            </button>
            <button
              type="button"
              className="btn-ghost px-2 py-1 text-xs"
              disabled={disabled}
              onClick={() => move('skipped')}
            >
              Skip
            </button>
            <button
              type="button"
              className="btn-ghost px-2 py-1 text-xs"
              disabled={disabled}
              onClick={remove}
              aria-label={`Remove ${meal.recipe.title}`}
            >
              Remove
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn-ghost px-2 py-1 text-xs"
            disabled={disabled}
            onClick={() => move('planned')}
          >
            {meal.status === 'cooked' ? 'Undo cooked' : 'Restore'}
          </button>
        )}
      </div>
      {error ? <p className="text-danger mt-1 text-xs">{error}</p> : null}
    </article>
  );
}
