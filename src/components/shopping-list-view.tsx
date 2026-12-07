'use client';

import { useRouter } from 'next/navigation';
import { useOptimistic, useState, useTransition } from 'react';
import { AISLE_LABELS, type Aisle } from '@/domain/aisles';
import { UNIT_CODES, UNIT_LABELS, type UnitCode, formatAmount } from '@/domain/units';
import { api, errorMessage } from '@/lib/api-client';
import { Alert, Progress } from './ui';

export interface ListItemData {
  id: string;
  name: string;
  aisle: Aisle;
  quantity: number | null;
  unit: UnitCode;
  checked: boolean;
  source: 'generated' | 'manual';
  recipes: string[];
}

type Toggle = { id: string; checked: boolean };

export function ShoppingListView({
  listId,
  items,
  readOnly,
}: {
  listId: string;
  items: ListItemData[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [optimistic, applyToggle] = useOptimistic(items, (state: ListItemData[], t: Toggle) =>
    state.map((i) => (i.id === t.id ? { ...i, checked: t.checked } : i)),
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const checked = optimistic.filter((i) => i.checked).length;
  const groups = new Map<Aisle, ListItemData[]>();
  for (const i of optimistic) groups.set(i.aisle, [...(groups.get(i.aisle) ?? []), i]);

  function toggle(item: ListItemData) {
    setError(null);
    startTransition(async () => {
      applyToggle({ id: item.id, checked: !item.checked });
      try {
        await api(`/shopping-lists/${listId}/items/${item.id}`, {
          method: 'PATCH',
          body: { checked: !item.checked },
        });
        router.refresh();
      } catch (err) {
        setError(errorMessage(err));
      }
    });
  }

  async function addItem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const qty = String(d.get('quantity') ?? '').trim();
    setBusy(true);
    setError(null);
    try {
      await api(`/shopping-lists/${listId}/items`, {
        method: 'POST',
        body: {
          name: String(d.get('name')),
          quantity: qty ? Number(qty.replace(',', '.')) : null,
          unit: String(d.get('unit')),
        },
      });
      form.reset();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await api(`/shopping-lists/${listId}/items/${id}`, { method: 'DELETE' });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function complete() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ restocked: number; notRestocked: string[] }>(
        `/shopping-lists/${listId}/complete`,
        {
          method: 'POST',
        },
      );
      setResult(
        `Done! ${res.restocked} item${res.restocked === 1 ? '' : 's'} added to the pantry.` +
          (res.notRestocked.length
            ? ` Not added (no amount or a different unit): ${res.notRestocked.join(', ')}.`
            : ''),
      );
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span>
            <strong>{checked}</strong> of {optimistic.length} in the trolley
          </span>
          {!readOnly ? (
            <button type="button" className="btn-primary" disabled={busy} onClick={complete}>
              Done shopping
            </button>
          ) : null}
        </div>
        <Progress value={checked} max={optimistic.length} label="Items bought" />
        {!readOnly ? (
          <p className="text-muted mt-2 text-xs">
            “Done shopping” moves everything ticked into your pantry and locks the list.
          </p>
        ) : null}
      </div>
      {result ? <Alert tone="success">{result}</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}

      {[...groups.entries()].map(([aisle, rows]) => (
        <section key={aisle} className="card" aria-labelledby={`list-aisle-${aisle}`}>
          <h2 id={`list-aisle-${aisle}`} className="text-lg font-semibold">
            {AISLE_LABELS[aisle]}
          </h2>
          <ul className="divide-line mt-1 divide-y">
            {rows.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-2">
                <input
                  id={`item-${item.id}`}
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-[var(--herb)]"
                  checked={item.checked}
                  disabled={readOnly}
                  onChange={() => toggle(item)}
                />
                <label htmlFor={`item-${item.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className={`font-medium ${item.checked ? 'text-muted line-through' : ''}`}>
                    {item.name}
                  </span>{' '}
                  <span className="text-muted text-sm">
                    {formatAmount(item.quantity, item.unit)}
                  </span>
                  {item.recipes.length ? (
                    <span className="text-muted block truncate text-xs">
                      for {item.recipes.join(', ')}
                    </span>
                  ) : item.source === 'manual' ? (
                    <span className="text-muted block text-xs">added by you</span>
                  ) : null}
                </label>
                {!readOnly ? (
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={() => remove(item.id)}
                    aria-label={`Remove ${item.name} from list`}
                  >
                    ✕
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {!readOnly ? (
        <form
          onSubmit={addItem}
          className="card grid grid-cols-[1fr_5rem_5.5rem] gap-2 sm:grid-cols-[1fr_6rem_6rem_auto] sm:items-end"
          aria-label="Add to this list"
        >
          <div className="col-span-3 sm:col-span-1">
            <label htmlFor="item-name" className="label">
              Add an item
            </label>
            <input
              id="item-name"
              name="name"
              className="input"
              required
              placeholder="e.g. Kitchen paper"
            />
          </div>
          <div>
            <label htmlFor="item-qty" className="label">
              Amount
            </label>
            <input
              id="item-qty"
              name="quantity"
              inputMode="decimal"
              className="input"
              placeholder="1"
            />
          </div>
          <div>
            <label htmlFor="item-unit" className="label">
              Unit
            </label>
            <select id="item-unit" name="unit" className="input px-2" defaultValue="pc">
              {UNIT_CODES.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
          </div>
          <button className="btn-secondary" disabled={busy}>
            Add
          </button>
        </form>
      ) : null}
    </div>
  );
}
