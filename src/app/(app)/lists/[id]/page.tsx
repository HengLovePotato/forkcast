import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DeleteListButton } from '@/components/delete-list-button';
import { ShoppingListView } from '@/components/shopping-list-view';
import { PageHeader } from '@/components/ui';
import { formatAmount } from '@/domain/units';
import { formatRange } from '@/domain/week';
import { plural } from '@/lib/format';
import { requireUser } from '@/server/auth/current-user';
import { AppError } from '@/server/http/errors';
import { parseId } from '@/server/http/handler';
import { getList } from '@/server/services/shopping.service';

export const metadata: Metadata = { title: 'Shopping list' };

export default async function ListPage({ params }: PageProps<'/lists/[id]'>) {
  const user = await requireUser();
  const { id } = await params;
  let list;
  try {
    list = await getList(user.id, parseId(id, 'Shopping list'));
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
  const { summary } = list;

  return (
    <>
      <nav className="mb-3 text-sm">
        <Link href="/lists" className="text-muted hover:text-ink">
          ← All lists
        </Link>
      </nav>
      <PageHeader
        title={list.name}
        subtitle={`${list.name.includes(formatRange(list.startDate, list.endDate)) ? '' : `${formatRange(list.startDate, list.endDate)} · `}from ${plural(summary.mealCount, 'planned meal')}${
          list.status === 'completed' ? ' · completed' : ''
        }`}
        actions={<DeleteListButton id={list.id} />}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ShoppingListView
            listId={list.id}
            items={list.items}
            readOnly={list.status !== 'active'}
          />
        </div>
        <aside className="space-y-4">
          <section className="card" aria-labelledby="covered">
            <h2 id="covered" className="text-lg font-semibold">
              Already in your pantry
            </h2>
            {summary.coveredByPantry.length === 0 ? (
              <p className="text-muted mt-1 text-sm">
                Nothing on this plan was fully covered by stock.
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {summary.coveredByPantry.map((c) => (
                  <li key={c.name} className="flex justify-between gap-2">
                    <span>{c.name}</span>
                    <span className="text-muted">{formatAmount(c.quantity, c.unit)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card" aria-labelledby="staples">
            <h2 id="staples" className="text-lg font-semibold">
              Staples skipped
            </h2>
            {summary.staplesSkipped.length === 0 ? (
              <p className="text-muted mt-1 text-sm">No staples needed.</p>
            ) : (
              <p className="text-muted mt-1 text-sm">{summary.staplesSkipped.join(', ')}</p>
            )}
            <Link
              href="/pantry?tab=ingredients"
              className="text-accent mt-2 inline-block text-xs font-semibold"
            >
              Manage staples
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
