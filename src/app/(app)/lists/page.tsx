import type { Metadata } from 'next';
import Link from 'next/link';
import { NewListForm } from '@/components/new-list-form';
import { EmptyState, PageHeader, Progress } from '@/components/ui';
import { addDays, formatRange, startOfWeek, todayIn } from '@/domain/week';
import { requireUser } from '@/server/auth/current-user';
import { listLists } from '@/server/services/shopping.service';

export const metadata: Metadata = { title: 'Shopping lists' };

export default async function ListsPage() {
  const user = await requireUser();
  const today = todayIn(user.timeZone);
  const weekEnd = addDays(startOfWeek(today, user.weekStartsOn), 6);
  const lists = await listLists(user.id);

  return (
    <>
      <PageHeader title="Shopping lists" subtitle="Built from your plan, grouped by aisle." />
      <NewListForm startDate={today} endDate={weekEnd} />
      <div className="mt-6">
        {lists.length === 0 ? (
          <EmptyState title="No lists yet">Build one from the meals you have planned.</EmptyState>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lists.map((l) => (
              <li key={l.id}>
                <Link href={`/lists/${l.id}`} className="card hover:border-accent/50 block">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-semibold">{l.name}</h2>
                    <span
                      className={`chip ${l.status === 'active' ? 'border-accent/30 bg-accent-soft text-accent' : 'bg-herb-soft text-herb'}`}
                    >
                      {l.status === 'active' ? 'Active' : 'Done'}
                    </span>
                  </div>
                  <p className="text-muted mb-2 text-xs">
                    {formatRange(l.startDate, l.endDate)} · {l.checkedCount}/{l.itemCount} items
                  </p>
                  <Progress value={l.checkedCount} max={l.itemCount} label={`${l.name} progress`} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
