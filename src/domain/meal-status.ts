/**
 * Lifecycle of a planned meal.
 *
 *   planned ──cook──▶ cooked      (ingredients are taken out of the pantry)
 *   planned ──skip──▶ skipped
 *   skipped ──restore──▶ planned
 *   cooked ──undo──▶ planned      (the exact amounts taken are put back)
 */
export const MEAL_STATUSES = ['planned', 'cooked', 'skipped'] as const;
export type MealStatus = (typeof MEAL_STATUSES)[number];

const ALLOWED: Record<MealStatus, readonly MealStatus[]> = {
  planned: ['cooked', 'skipped'],
  cooked: ['planned'],
  skipped: ['planned'],
};

export function canTransition(from: MealStatus, to: MealStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function allowedTransitions(from: MealStatus): readonly MealStatus[] {
  return ALLOWED[from];
}

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};
