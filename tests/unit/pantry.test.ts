import { describe, expect, it } from 'vitest';
import { addToStock, planPantryDeductions } from '@/domain/pantry';

const pantry = [
  { id: 'p-rice', ingredientId: 'rice', quantity: 1, unit: 'kg' as const },
  { id: 'p-eggs', ingredientId: 'eggs', quantity: 2, unit: 'pc' as const },
  { id: 'p-milk', ingredientId: 'milk', quantity: 500, unit: 'ml' as const },
];

describe('planPantryDeductions', () => {
  it('converts to the pantry unit and never goes below zero', () => {
    const result = planPantryDeductions(
      [
        { ingredientId: 'rice', quantity: 300, unit: 'g' },
        { ingredientId: 'eggs', quantity: 4, unit: 'pc' },
      ],
      pantry,
    );
    expect(result).toEqual([
      { pantryItemId: 'p-rice', ingredientId: 'rice', quantity: 0.3, unit: 'kg' },
      { pantryItemId: 'p-eggs', ingredientId: 'eggs', quantity: 2, unit: 'pc' },
    ]);
  });

  it('skips incompatible units, unmeasured and missing ingredients', () => {
    const result = planPantryDeductions(
      [
        { ingredientId: 'milk', quantity: 2, unit: 'pc' },
        { ingredientId: 'rice', quantity: null, unit: 'g' },
        { ingredientId: 'salt', quantity: 1, unit: 'tsp' },
      ],
      pantry,
    );
    expect(result).toEqual([]);
  });

  it('merges repeated ingredients into one deduction', () => {
    const result = planPantryDeductions(
      [
        { ingredientId: 'milk', quantity: 1, unit: 'cup' },
        { ingredientId: 'milk', quantity: 100, unit: 'ml' },
      ],
      pantry,
    );
    expect(result).toHaveLength(1);
    expect(result[0]!.quantity).toBeCloseTo(336.588, 3);
  });
});

describe('addToStock', () => {
  it('adds compatible amounts in the stock unit', () => {
    expect(addToStock({ quantity: 1, unit: 'kg' }, { quantity: 500, unit: 'g' })).toBe(1.5);
  });

  it('returns null for incompatible units', () => {
    expect(addToStock({ quantity: 1, unit: 'kg' }, { quantity: 1, unit: 'pc' })).toBeNull();
  });
});
