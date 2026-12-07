import type { Metadata } from 'next';
import Link from 'next/link';
import { MealCard } from '@/components/meal-card';
import { NewListButton } from '@/components/new-list-button';
import { EmptyState, PageHeader, Progress } from '@/components/ui';
import { formatAmount } from '@/domain/units';
import { daysBetween, formatDay, formatRange } from '@/domain/week';
import { plural, relativeDay } from '@/lib/format';
import { requireUser } from '@/server/auth/current-user';
import { getToday } from '@/server/services/dashboard.service';

export const metadata: Metadata = { title: 'Today' };

export default async function TodayPage() {
  const user = await requireUser();
  const t = await getToday(user);
  const total = t.week.planned + t.week.cooked + t.week.skipped;

  return (
    <>
      <PageHeader
        title={`Hi, ${user.name}`}
        subtitle={formatDay(t.today, { weekday: 'long', day: 'numeric', month: 'long' })}
        actions={
          <Link href="/plan" className="btn-secondary">
            Open the week
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section aria-labelledby="today-meals" className="card lg:col-span-2">
          <h2 id="today-meals" className="text-xl font-semibold">
            Today&rsquo;s meals
          </h2>
          {t.todaysMeals.length === 0 ? (
            <div className="mt-3">
              <EmptyState title="Nothing planned for today">
                <Link href="/plan" className="text-accent font-semibold">
                  Plan a meal
                </Link>{' '}
                or check what&rsquo;s in the pantry.
              </EmptyState>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {t.todaysMeals.map((m) => (
                <MealCard key={m.id} meal={m} />
              ))}
            </div>
          )}

          {t.upcoming.length > 0 ? (
            <>
              <h3 className="text-muted mt-6 text-sm font-semibold tracking-wide uppercase">
                Coming up
              </h3>
              <ul className="divide-line mt-2 divide-y">
                {t.upcoming.slice(0, 6).map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="text-muted">{relativeDay(m.date, t.today)} · </span>
                      <Link
                        href={`/recipes/${m.recipe.id}?servings=${m.servings}`}
                        className="hover:text-accent font-medium"
                      >
                        {m.recipe.title}
                      </Link>
                    </span>
                    <span className="text-muted shrink-0 text-xs capitalize">{m.slot}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>

        <div className="space-y-4">
          <section aria-labelledby="week-progress" className="card">
            <h2 id="week-progress" className="text-xl font-semibold">
              This week
            </h2>
            <p className="text-muted text-xs">{formatRange(t.weekStart, t.weekEnd)}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="bg-herb-soft rounded-lg py-2">
                <p className="text-herb text-2xl font-semibold">{t.week.cooked}</p>
                <p className="text-herb text-xs">cooked</p>
              </div>
              <div className="bg-surface-2 rounded-lg py-2">
                <p className="text-2xl font-semibold">{t.week.planned}</p>
                <p className="text-muted text-xs">to go</p>
              </div>
              <div className="bg-amber-soft rounded-lg py-2">
                <p className="text-amber text-2xl font-semibold">{t.week.skipped}</p>
                <p className="text-amber text-xs">skipped</p>
              </div>
            </div>
            <div className="mt-3">
              <Progress
                value={t.week.cooked + t.week.skipped}
                max={total}
                label="Meals done this week"
              />
            </div>
          </section>

          <section aria-labelledby="shopping" className="card">
            <h2 id="shopping" className="text-xl font-semibold">
              Shopping
            </h2>
            {t.activeList ? (
              <Link
                href={`/lists/${t.activeList.id}`}
                className="border-line hover:bg-surface-2 mt-2 block rounded-xl border p-3"
              >
                <p className="font-medium">{t.activeList.name}</p>
                <p className="text-muted mb-2 text-xs">
                  {t.activeList.checkedCount} of {plural(t.activeList.itemCount, 'item')} in the
                  trolley
                </p>
                <Progress
                  value={t.activeList.checkedCount}
                  max={t.activeList.itemCount}
                  label="Items bought"
                />
              </Link>
            ) : (
              <div className="text-muted mt-2 space-y-2 text-sm">
                <p>No list on the go.</p>
                <NewListButton
                  startDate={t.today}
                  endDate={t.weekEnd}
                  label="List for the rest of the week"
                />
              </div>
            )}
          </section>

          <section aria-labelledby="use-it-up" className="card">
            <h2 id="use-it-up" className="text-xl font-semibold">
              Use it up
            </h2>
            {t.expiring.length === 0 ? (
              <p className="text-muted mt-2 text-sm">Nothing in the pantry is about to go off.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {t.expiring.map((p) => {
                  const days = daysBetween(t.today, p.bestBefore!);
                  const tone =
                    days < 0
                      ? 'bg-danger-soft text-danger'
                      : days <= 1
                        ? 'bg-amber-soft text-amber'
                        : 'bg-surface-2 text-muted';
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate">
                        {p.name}{' '}
                        <span className="text-muted">· {formatAmount(p.quantity, p.unit)}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}
                      >
                        {days < 0
                          ? `expired ${-days}d ago`
                          : days === 0
                            ? 'today'
                            : `${days}d left`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
