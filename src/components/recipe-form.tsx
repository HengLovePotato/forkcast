'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { UNIT_CODES, UNIT_LABELS, type UnitCode } from '@/domain/units';
import { ApiError, api } from '@/lib/api-client';
import { recipeInputSchema } from '@/lib/schemas';
import { Alert, FieldError } from './ui';

export interface RecipeFormValues {
  id?: string;
  title: string;
  description: string;
  servings: number;
  prepMinutes: number | null;
  cookMinutes: number | null;
  instructions: string;
  tags: string[];
  sourceUrl: string | null;
  ingredients: Array<{ name: string; quantity: number | null; unit: UnitCode; note: string }>;
}

interface Row {
  key: number;
  name: string;
  quantity: string;
  unit: UnitCode;
  note: string;
}

let nextKey = 1;
const blankRow = (): Row => ({ key: nextKey++, name: '', quantity: '', unit: 'g', note: '' });

const toNumberOrNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

export function RecipeForm({
  initial,
  ingredientNames,
}: {
  initial?: RecipeFormValues;
  ingredientNames: string[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(
    initial?.ingredients.length
      ? initial.ingredients.map((i) => ({
          key: nextKey++,
          name: i.name,
          quantity: i.quantity === null ? '' : String(i.quantity),
          unit: i.unit,
          note: i.note,
        }))
      : [blankRow(), blankRow(), blankRow()],
  );
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (index: number, dir: -1 | 1) =>
    setRows((rs) => {
      const next = [...rs];
      const [row] = next.splice(index, 1);
      next.splice(index + dir, 0, row!);
      return next;
    });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const str = (k: string) => String(data.get(k) ?? '');
    const payload = {
      title: str('title'),
      description: str('description'),
      servings: Number(str('servings')),
      prepMinutes: toNumberOrNull(str('prepMinutes')),
      cookMinutes: toNumberOrNull(str('cookMinutes')),
      instructions: str('instructions'),
      tags: str('tags')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      sourceUrl: str('sourceUrl').trim() || null,
      ingredients: rows
        .filter((r) => r.name.trim() !== '')
        .map((r) => ({
          name: r.name,
          quantity: toNumberOrNull(r.quantity),
          unit: r.unit,
          note: r.note,
        })),
    };
    const parsed = recipeInputSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      setMessage('Please fix the highlighted fields.');
      return;
    }
    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      const { recipe } = initial?.id
        ? await api<{ recipe: { id: string } }>(`/recipes/${initial.id}`, {
            method: 'PATCH',
            body: parsed.data,
          })
        : await api<{ recipe: { id: string } }>('/recipes', { method: 'POST', body: parsed.data });
      router.push(`/recipes/${recipe.id}`);
      router.refresh();
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setMessage(err.message);
      } else setMessage('Could not save. Try again.');
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {message ? <Alert>{message}</Alert> : null}
      <div className="card space-y-4">
        <div>
          <label htmlFor="title" className="label">
            Title
          </label>
          <input
            id="title"
            name="title"
            className="input"
            defaultValue={initial?.title}
            placeholder="e.g. Red lentil dal"
          />
          <FieldError messages={errors.title} />
        </div>
        <div>
          <label htmlFor="description" className="label">
            Short description
          </label>
          <input
            id="description"
            name="description"
            className="input"
            defaultValue={initial?.description}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="servings" className="label">
              Servings
            </label>
            <input
              id="servings"
              name="servings"
              type="number"
              min={1}
              max={50}
              className="input"
              defaultValue={initial?.servings ?? 2}
            />
            <FieldError messages={errors.servings} />
          </div>
          <div>
            <label htmlFor="prepMinutes" className="label">
              Prep (min)
            </label>
            <input
              id="prepMinutes"
              name="prepMinutes"
              type="number"
              min={0}
              className="input"
              defaultValue={initial?.prepMinutes ?? ''}
            />
          </div>
          <div>
            <label htmlFor="cookMinutes" className="label">
              Cook (min)
            </label>
            <input
              id="cookMinutes"
              name="cookMinutes"
              type="number"
              min={0}
              className="input"
              defaultValue={initial?.cookMinutes ?? ''}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tags" className="label">
              Tags <span className="font-normal normal-case">(comma separated)</span>
            </label>
            <input
              id="tags"
              name="tags"
              className="input"
              defaultValue={initial?.tags.join(', ')}
              placeholder="dinner, quick"
            />
            <FieldError messages={errors.tags} />
          </div>
          <div>
            <label htmlFor="sourceUrl" className="label">
              Source link
            </label>
            <input
              id="sourceUrl"
              name="sourceUrl"
              type="url"
              className="input"
              defaultValue={initial?.sourceUrl ?? ''}
              placeholder="https://…"
            />
            <FieldError messages={errors.sourceUrl} />
          </div>
        </div>
      </div>

      <fieldset className="card">
        <legend className="sr-only">Ingredients</legend>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Ingredients</h2>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setRows((rs) => [...rs, blankRow()])}
          >
            + Add ingredient
          </button>
        </div>
        <FieldError messages={errors.ingredients} />
        <datalist id="ingredient-names">
          {ingredientNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <ol className="space-y-2">
          {rows.map((row, i) => (
            <li
              key={row.key}
              className="grid grid-cols-[4.5rem_5rem_minmax(0,1fr)] gap-2 sm:grid-cols-[5.5rem_6rem_minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <input
                aria-label={`Amount for ingredient ${i + 1}`}
                className="input"
                inputMode="decimal"
                placeholder="Qty"
                value={row.quantity}
                onChange={(e) => update(row.key, { quantity: e.target.value })}
              />
              <select
                aria-label={`Unit for ingredient ${i + 1}`}
                className="input px-2"
                value={row.unit}
                onChange={(e) => update(row.key, { unit: e.target.value as UnitCode })}
              >
                {UNIT_CODES.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
              <input
                aria-label={`Ingredient ${i + 1}`}
                className="input"
                list="ingredient-names"
                placeholder="Ingredient"
                value={row.name}
                onChange={(e) => update(row.key, { name: e.target.value })}
              />
              <input
                aria-label={`Note for ingredient ${i + 1}`}
                className="input col-span-2 sm:col-span-1"
                placeholder="Note (optional)"
                value={row.note}
                onChange={(e) => update(row.key, { note: e.target.value })}
              />
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  className="btn-ghost px-2"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label={`Move ingredient ${i + 1} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn-ghost px-2"
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Move ingredient ${i + 1} down`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn-ghost px-2"
                  onClick={() =>
                    setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== row.key) : rs))
                  }
                  aria-label={`Remove ingredient ${i + 1}`}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-muted mt-2 text-xs">
          Leave the amount empty for “to taste” ingredients.
        </p>
      </fieldset>

      <div className="card">
        <label htmlFor="instructions" className="label">
          Method
        </label>
        <textarea
          id="instructions"
          name="instructions"
          rows={8}
          className="input"
          defaultValue={initial?.instructions}
          placeholder={'1. Chop…\n2. Fry…'}
        />
      </div>

      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : initial?.id ? 'Save changes' : 'Create recipe'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => router.back()}>
          Cancel
        </button>
      </div>
    </form>
  );
}
