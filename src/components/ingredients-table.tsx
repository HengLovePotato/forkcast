'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AISLES, AISLE_LABELS, type Aisle } from '@/domain/aisles';
import { api, errorMessage } from '@/lib/api-client';

export interface IngredientRowData {
  id: string;
  name: string;
  aisle: Aisle;
  isStaple: boolean;
  recipeCount: number;
}

/** Fix guessed aisles and mark staples that shopping lists should skip. */
export function IngredientsTable({ ingredients }: { ingredients: IngredientRowData[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function patch(id: string, body: Record<string, unknown>) {
    setError(null);
    try {
      await api(`/ingredients/${id}`, { method: 'PATCH', body });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="card overflow-x-auto">
      <p className="mb-3 text-sm text-muted">
        <strong className="text-ink">Staples</strong> (salt, oil, spices you always have) are left off generated shopping lists.
        The aisle decides where an item sits on the list.
      </p>
      {error ? <p className="mb-2 text-sm text-danger">{error}</p> : null}
      <table className="w-full min-w-[32rem] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs tracking-wide text-muted uppercase">
            <th className="py-2 font-semibold">Ingredient</th>
            <th className="py-2 font-semibold">Aisle</th>
            <th className="py-2 text-center font-semibold">Staple</th>
            <th className="py-2 text-right font-semibold">Recipes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {ingredients.map((i) => (
            <tr key={i.id}>
              <td className="py-2 font-medium">{i.name}</td>
              <td className="py-2">
                <select
                  aria-label={`Aisle for ${i.name}`}
                  className="input w-44 px-2 py-1"
                  defaultValue={i.aisle}
                  onChange={(e) => patch(i.id, { aisle: e.target.value })}
                >
                  {AISLES.map((a) => (
                    <option key={a} value={a}>
                      {AISLE_LABELS[a]}
                    </option>
                  ))}
                </select>
              </td>
              <td className="py-2 text-center">
                <input
                  type="checkbox"
                  aria-label={`${i.name} is a staple`}
                  className="h-4 w-4 accent-[var(--accent)]"
                  defaultChecked={i.isStaple}
                  onChange={(e) => patch(i.id, { isStaple: e.target.checked })}
                />
              </td>
              <td className="py-2 text-right text-muted tabular-nums">{i.recipeCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
