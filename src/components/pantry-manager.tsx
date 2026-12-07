'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AISLE_LABELS, type Aisle } from '@/domain/aisles';
import { UNIT_CODES, UNIT_LABELS, type UnitCode, formatAmount } from '@/domain/units';
import { daysBetween } from '@/domain/week';
import { api, errorMessage } from '@/lib/api-client';
import { EmptyState } from './ui';

export interface PantryRowData {
  id: string;
  name: string;
  aisle: Aisle;
  quantity: number;
  unit: UnitCode;
  bestBefore: string | null;
}

function BestBefore({ date, today }: { date: string | null; today: string }) {
  if (!date) return <span className="text-muted text-xs">—</span>;
  const days = daysBetween(today, date);
  const tone =
    days < 0 ? 'bg-danger-soft text-danger' : days <= 3 ? 'bg-amber-soft text-amber' : 'text-muted';
  const label = days < 0 ? 'expired' : days === 0 ? 'today' : days <= 3 ? `${days}d left` : date;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}

function PantryRow({ item, today }: { item: PantryRowData; today: string }) {
  const router = useRouter();
  const [qty, setQty] = useState(String(item.quantity));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await api(`/pantry/${item.id}`, { method: 'PATCH', body });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li
      className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[1fr_9rem_6rem_auto] ${item.quantity === 0 ? 'opacity-60' : ''}`}
    >
      <span className="min-w-0">
        <span className="font-medium">{item.name}</span>
        {item.quantity === 0 ? <span className="text-muted ml-2 text-xs">used up</span> : null}
        <span className="text-muted block text-xs sm:hidden">
          {formatAmount(item.quantity, item.unit)}
        </span>
      </span>
      <form
        className="col-span-2 flex items-center gap-1 sm:col-span-1"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(qty.replace(',', '.'));
          if (Number.isFinite(n) && n >= 0) void save({ quantity: n });
          else setError('Enter a number');
        }}
      >
        <input
          aria-label={`Quantity of ${item.name}`}
          className="input w-20 px-2 py-1"
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
        <span className="text-muted w-10 text-xs">{UNIT_LABELS[item.unit]}</span>
        {qty !== String(item.quantity) ? (
          <button className="btn-secondary px-2 py-1 text-xs" disabled={busy}>
            Save
          </button>
        ) : null}
      </form>
      <span className="hidden sm:block">
        <BestBefore date={item.bestBefore} today={today} />
      </span>
      <button
        type="button"
        className="btn-ghost row-start-1 px-2 py-1 text-xs sm:row-auto"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api(`/pantry/${item.id}`, { method: 'DELETE' });
            router.refresh();
          } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
          }
        }}
        aria-label={`Remove ${item.name}`}
      >
        Remove
      </button>
      {error ? <p className="text-danger col-span-full text-xs">{error}</p> : null}
    </li>
  );
}

export function PantryManager({
  items,
  today,
  ingredientNames,
}: {
  items: PantryRowData[];
  today: string;
  ingredientNames: string[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const groups = new Map<Aisle, PantryRowData[]>();
  // In-stock items first; used-up ones sink to the bottom of their aisle.
  const ordered = [...items].sort((a, b) => Number(a.quantity === 0) - Number(b.quantity === 0));
  for (const i of ordered) groups.set(i.aisle, [...(groups.get(i.aisle) ?? []), i]);

  async function onAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    setBusy(true);
    setError(null);
    try {
      await api('/pantry', {
        method: 'PUT',
        body: {
          name: String(d.get('name')),
          quantity: Number(String(d.get('quantity')).replace(',', '.')),
          unit: String(d.get('unit')),
          bestBefore: String(d.get('bestBefore') || '') || null,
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

  return (
    <div className="space-y-4">
      <form
        onSubmit={onAdd}
        className="card grid gap-2 sm:grid-cols-[1fr_6rem_6rem_10rem_auto] sm:items-end"
        aria-label="Add to pantry"
      >
        <div>
          <label htmlFor="pantry-name" className="label">
            Ingredient
          </label>
          <input
            id="pantry-name"
            name="name"
            list="pantry-ingredients"
            className="input"
            required
            placeholder="e.g. Basmati rice"
          />
          <datalist id="pantry-ingredients">
            {ingredientNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="pantry-qty" className="label">
            Amount
          </label>
          <input
            id="pantry-qty"
            name="quantity"
            inputMode="decimal"
            className="input"
            required
            placeholder="500"
          />
        </div>
        <div>
          <label htmlFor="pantry-unit" className="label">
            Unit
          </label>
          <select id="pantry-unit" name="unit" className="input px-2" defaultValue="g">
            {UNIT_CODES.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pantry-bb" className="label">
            Best before
          </label>
          <input id="pantry-bb" name="bestBefore" type="date" className="input" />
        </div>
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Set stock'}
        </button>
        {error ? <p className="text-danger text-xs sm:col-span-5">{error}</p> : null}
        <p className="text-muted text-xs sm:col-span-5">
          Setting an ingredient that is already stocked replaces its amount.
        </p>
      </form>

      {items.length === 0 ? (
        <EmptyState title="The pantry is empty">
          Add what you already have so shopping lists can skip it.
        </EmptyState>
      ) : (
        [...groups.entries()].map(([aisle, rows]) => (
          <section key={aisle} className="card" aria-labelledby={`aisle-${aisle}`}>
            <h2 id={`aisle-${aisle}`} className="text-lg font-semibold">
              {AISLE_LABELS[aisle]}{' '}
              <span className="text-muted text-sm font-normal">· {rows.length}</span>
            </h2>
            <ul className="divide-line divide-y">
              {rows.map((r) => (
                <PantryRow key={`${r.id}-${r.quantity}`} item={r} today={today} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
