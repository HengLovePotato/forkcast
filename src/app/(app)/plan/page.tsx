import type { Metadata } from 'next';
import Link from 'next/link';
import { AddMealPopover } from '@/components/add-meal-popover';
import { MealCard } from '@/components/meal-card';
import { NewListButton } from '@/components/new-list-button';
import { PageHeader } from '@/components/ui';
import { MEAL_SLOTS, SLOT_LABELS } from '@/domain/meal-status';
import {
  addDays,
  formatDay,
  formatRange,
  isIsoDate,
  startOfWeek,
  todayIn,
  weekDates,
} from '@/domain/week';
import { requireUser } from '@/server/auth/current-user';
import { listMeals } from '@/server/services/meal.service';
import { listRecipes } from '@/server/services/recipe.service';

export const metadata: Metadata = { title: 'Weekly plan' };

const GRID = 'lg:grid lg:grid-cols-[10rem_repeat(4,minmax(0,1fr))] lg:gap-3';

export default async function PlanPage({ searchParams }: PageProps<'/plan'>) {
  const user = await requireUser();
  const { week } = await searchParams;
  const today = todayIn(user.timeZone);
  const anchor = typeof week === 'string' && isIsoDate(week) ? week : today;
  const start = startOfWeek(anchor, user.weekStartsOn);
  const end = addDays(start, 6);
  const [meals, recipes] = await Promise.all([
    listMeals(user.id, start, end),
    listRecipes(user.id),
  ]);
  const options = recipes.map((r) => ({ id: r.id, title: r.title }));
  const isThisWeek = start === startOfWeek(today, user.weekStartsOn);
  const planned = meals.filter((m) => m.status === 'planned').length;

  return (
    <>
      <PageHeader
        title="Weekly plan"
        subtitle={`${formatRange(start, end)} · ${planned} meal${planned === 1 ? '' : 's'} still to cook`}
        actions={
          <>
            <nav aria-label="Weeks" className="flex items-center gap-1">
              <Link
                href={`/plan?week=${addDays(start, -7)}`}
                className="btn-secondary px-2.5"
                aria-label="Previous week"
              >
                ←
              </Link>
              {!isThisWeek ? (
                <Link href="/plan" className="btn-secondary">
                  This week
                </Link>
              ) : null}
              <Link
                href={`/plan?week=${addDays(start, 7)}`}
                className="btn-secondary px-2.5"
                aria-label="Next week"
              >
                →
              </Link>
            </nav>
            <NewListButton
              startDate={isThisWeek ? today : start}
              endDate={end}
              label="Shopping list for this week"
            />
          </>
        }
      />

      <div
        className={`text-muted mb-2 hidden px-3 text-xs font-semibold tracking-wide uppercase ${GRID}`}
        aria-hidden="true"
      >
        <span>Day</span>
        {MEAL_SLOTS.map((s) => (
          <span key={s}>{SLOT_LABELS[s]}</span>
        ))}
      </div>

      <div className="space-y-3">
        {weekDates(start).map((date) => {
          const dayMeals = meals.filter((m) => m.date === date);
          const isToday = date === today;
          return (
            <section
              key={date}
              aria-label={formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}
              className={`rounded-2xl border p-3 ${GRID} ${
                isToday ? 'border-accent bg-surface ring-accent/30 ring-1' : 'border-line'
              } ${date < today ? 'bg-surface/60' : 'bg-surface'}`}
            >
              <header className="mb-2 flex items-start justify-between gap-2 lg:mb-0 lg:flex-col lg:justify-start">
                <div>
                  <h2 className="font-serif text-lg leading-tight font-semibold">
                    {formatDay(date, { weekday: 'long' })}
                  </h2>
                  <p className="text-muted text-sm">
                    {formatDay(date, { day: 'numeric', month: 'short' })}
                    {isToday ? (
                      <span className="chip border-accent/30 bg-accent-soft text-accent ml-2">
                        Today
                      </span>
                    ) : null}
                  </p>
                </div>
                <AddMealPopover
                  date={date}
                  recipes={options}
                  defaultServings={user.householdSize}
                />
              </header>
              {MEAL_SLOTS.map((slot) => {
                const inSlot = dayMeals.filter((m) => m.slot === slot);
                return (
                  <div
                    key={slot}
                    className={`space-y-2 ${inSlot.length ? 'mb-2 lg:mb-0' : 'hidden lg:block'}`}
                  >
                    {inSlot.map((m) => (
                      <MealCard key={m.id} meal={m} compact />
                    ))}
                    {inSlot.length === 0 ? (
                      <div className="border-line text-muted/70 flex h-full min-h-16 items-center justify-center rounded-xl border border-dashed text-xs">
                        —
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {dayMeals.length === 0 ? (
                <p className="text-muted text-sm lg:hidden">Nothing planned.</p>
              ) : null}
            </section>
          );
        })}
      </div>
    </>
  );
}
