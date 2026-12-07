import 'server-only';
import { addDays, startOfWeek, todayIn } from '@/domain/week';
import type { PublicUser } from './auth.service';
import { listMeals, type MealView, statsBetween, type WeekStats } from './meal.service';
import { expiringBy, type PantryView } from './pantry.service';
import { listLists, type ListSummaryView } from './shopping.service';

export interface TodayView {
  today: string;
  weekStart: string;
  weekEnd: string;
  todaysMeals: MealView[];
  upcoming: MealView[];
  week: WeekStats;
  expiring: PantryView[];
  activeList: ListSummaryView | null;
}

/** Everything the "Today" screen shows, computed in the user's time zone. */
export async function getToday(user: PublicUser, now = new Date()): Promise<TodayView> {
  const today = todayIn(user.timeZone, now);
  const weekStart = startOfWeek(today, user.weekStartsOn);
  const weekEnd = addDays(weekStart, 6);
  const [meals, week, expiring, lists] = await Promise.all([
    listMeals(user.id, today, addDays(today, 3)),
    statsBetween(user.id, weekStart, weekEnd),
    expiringBy(user.id, addDays(today, 3)),
    listLists(user.id),
  ]);
  return {
    today,
    weekStart,
    weekEnd,
    todaysMeals: meals.filter((m) => m.date === today),
    upcoming: meals.filter((m) => m.date > today && m.status === 'planned'),
    week,
    expiring,
    activeList: lists.find((l) => l.status === 'active') ?? null,
  };
}
