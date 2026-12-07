'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MEAL_SLOTS, type MealSlot, SLOT_LABELS } from '@/domain/meal-status';
import { api, errorMessage } from '@/lib/api-client';

export interface RecipeOption {
  id: string;
  title: string;
}

/** Inline "add a meal" form for one day (or one recipe, when `recipeId` is fixed). */
export function AddMealForm({
  date,
  recipes,
  defaultServings,
  defaultSlot = 'dinner',
  recipeId,
  showDate = false,
  onDone,
}: {
  date: string;
  recipes: RecipeOption[];
  defaultServings: number;
  defaultSlot?: MealSlot;
  recipeId?: string;
  showDate?: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await api('/meals', {
        method: 'POST',
        body: {
          recipeId: recipeId ?? String(data.get('recipeId')),
          date: String(data.get('date') ?? date),
          slot: String(data.get('slot')),
          servings: Number(data.get('servings')),
          note: String(data.get('note') ?? ''),
        },
      });
      setSaved(true);
      form.reset();
      router.refresh();
      onDone?.();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const id = (name: string) => `${name}-${recipeId ?? date}`;

  if (!recipeId && recipes.length === 0) {
    return <p className="text-muted text-xs">Add a recipe first, then plan it here.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2" aria-label={`Add a meal on ${date}`}>
      {recipeId ? null : (
        <div>
          <label htmlFor={id('recipe')} className="label">
            Recipe
          </label>
          <select id={id('recipe')} name="recipeId" className="input" required defaultValue="">
            <option value="" disabled>
              Choose a recipe…
            </option>
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
      )}
      {showDate ? (
        <div>
          <label htmlFor={id('date')} className="label">
            Day
          </label>
          <input
            id={id('date')}
            name="date"
            type="date"
            className="input"
            defaultValue={date}
            required
          />
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={id('slot')} className="label">
            Meal
          </label>
          <select id={id('slot')} name="slot" className="input" defaultValue={defaultSlot}>
            {MEAL_SLOTS.map((s) => (
              <option key={s} value={s}>
                {SLOT_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={id('servings')} className="label">
            Servings
          </label>
          <input
            id={id('servings')}
            name="servings"
            type="number"
            min={1}
            max={50}
            className="input"
            defaultValue={defaultServings}
            required
          />
        </div>
      </div>
      <div>
        <label htmlFor={id('note')} className="label">
          Note <span className="font-normal normal-case">(optional)</span>
        </label>
        <input
          id={id('note')}
          name="note"
          className="input"
          maxLength={200}
          placeholder="e.g. double the chilli"
        />
      </div>
      <button type="submit" className="btn-primary w-full" disabled={busy}>
        {busy ? 'Adding…' : 'Add to plan'}
      </button>
      {error ? <p className="text-danger text-xs">{error}</p> : null}
      {saved && recipeId ? <p className="text-herb text-xs">Added to your plan.</p> : null}
    </form>
  );
}
