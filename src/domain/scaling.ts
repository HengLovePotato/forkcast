import { roundTo } from './units';

/** Scale a recipe quantity from the recipe's servings to the servings being cooked. */
export function scaleQuantity(
  quantity: number | null,
  recipeServings: number,
  targetServings: number,
): number | null {
  if (quantity === null) return null;
  if (recipeServings <= 0) throw new RangeError('recipeServings must be positive');
  if (targetServings <= 0) throw new RangeError('targetServings must be positive');
  return roundTo((quantity * targetServings) / recipeServings, 3);
}

export function scaleFactor(recipeServings: number, targetServings: number): number {
  if (recipeServings <= 0 || targetServings <= 0) throw new RangeError('servings must be positive');
  return targetServings / recipeServings;
}
