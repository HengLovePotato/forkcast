'use client';

import { useState } from 'react';
import { AISLE_LABELS, type Aisle } from '@/domain/aisles';
import { scaleQuantity } from '@/domain/scaling';
import { type UnitCode, formatAmount } from '@/domain/units';

export interface ScalerLine {
  id: string;
  name: string;
  aisle: Aisle;
  quantity: number | null;
  unit: UnitCode;
  note: string;
}

/** Ingredient list with a servings stepper; amounts rescale as you change it. */
export function RecipeScaler({
  servings,
  initialServings,
  lines,
}: {
  servings: number;
  initialServings?: number;
  lines: ScalerLine[];
}) {
  const [target, setTarget] = useState(initialServings ?? servings);
  const set = (n: number) => setTarget(Math.min(50, Math.max(1, n)));

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Ingredients</h2>
        <div className="flex items-center gap-1" role="group" aria-label="Servings">
          <button
            type="button"
            className="btn-secondary h-8 w-8 p-0"
            onClick={() => set(target - 1)}
            aria-label="Fewer servings"
          >
            −
          </button>
          <output aria-live="polite" className="min-w-[6.5rem] text-center text-sm font-medium">
            {target} serving{target === 1 ? '' : 's'}
          </output>
          <button
            type="button"
            className="btn-secondary h-8 w-8 p-0"
            onClick={() => set(target + 1)}
            aria-label="More servings"
          >
            +
          </button>
        </div>
      </div>
      {target !== servings ? (
        <p className="text-muted mt-1 text-xs">
          Scaled from {servings} ·{' '}
          <button
            type="button"
            className="text-accent font-semibold"
            onClick={() => setTarget(servings)}
          >
            reset
          </button>
        </p>
      ) : null}
      <ul className="divide-line mt-3 divide-y">
        {lines.map((l) => (
          <li key={l.id} className="flex items-baseline justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="font-medium">{l.name}</span>
              {l.note ? <span className="text-muted text-sm">, {l.note}</span> : null}
              <span className="sr-only"> ({AISLE_LABELS[l.aisle]})</span>
            </span>
            <span data-testid="amount" className="shrink-0 text-sm tabular-nums">
              {formatAmount(scaleQuantity(l.quantity, servings, target), l.unit)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
