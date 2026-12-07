import { describe, expect, it } from 'vitest';
import { type IngredientNeed, buildShoppingPlan, roundForPurchase } from '@/domain/shopping';

const need = (
  over: Partial<IngredientNeed> & Pick<IngredientNeed, 'ingredientId'>,
): IngredientNeed => ({
  name: over.ingredientId,
  aisle: 'other',
  isStaple: false,
  quantity: 1,
  unit: 'pc',
  recipeTitle: 'Recipe',
  ...over,
});

describe('roundForPurchase', () => {
  it('rounds countable units up to whole numbers', () => {
    expect(roundForPurchase(1.2, 'pc')).toEqual({ quantity: 2, unit: 'pc' });
    expect(roundForPurchase(0.5, 'can')).toEqual({ quantity: 1, unit: 'can' });
    expect(roundForPurchase(3, 'clove')).toEqual({ quantity: 3, unit: 'clove' });
  });

  it('rounds grams and millilitres up and promotes big amounts', () => {
    expect(roundForPurchase(212.4, 'g')).toEqual({ quantity: 213, unit: 'g' });
    expect(roundForPurchase(1300, 'g')).toEqual({ quantity: 1.5, unit: 'kg' });
    expect(roundForPurchase(1.1, 'cup')).toEqual({ quantity: 1.25, unit: 'cup' });
  });
});

describe('buildShoppingPlan', () => {
  it('sums the same ingredient across meals in the shared unit', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'flour', unit: 'cup', quantity: 1, recipeTitle: 'Pancakes' }),
        need({ ingredientId: 'flour', unit: 'cup', quantity: 0.5, recipeTitle: 'Bread' }),
      ],
      [],
    );
    expect(plan.items).toEqual([
      {
        ingredientId: 'flour',
        name: 'flour',
        aisle: 'other',
        quantity: 1.5,
        unit: 'cup',
        recipes: ['Bread', 'Pancakes'],
      },
    ]);
  });

  it('converts mixed units to the base unit', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'rice', unit: 'kg', quantity: 0.5 }),
        need({ ingredientId: 'rice', unit: 'g', quantity: 300 }),
      ],
      [],
    );
    expect(plan.items[0]).toMatchObject({ quantity: 800, unit: 'g' });
  });

  it('keeps incompatible units of one ingredient on separate lines', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'garlic', unit: 'clove', quantity: 3 }),
        need({ ingredientId: 'garlic', unit: 'pc', quantity: 1 }),
      ],
      [],
    );
    expect(plan.items.map((i) => `${i.quantity} ${i.unit}`).sort()).toEqual(['1 pc', '3 clove']);
  });

  it('subtracts pantry stock and reports fully covered ingredients', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'milk', unit: 'ml', quantity: 600 }),
        need({ ingredientId: 'eggs', unit: 'pc', quantity: 4 }),
      ],
      [
        { ingredientId: 'milk', quantity: 1, unit: 'l' },
        { ingredientId: 'eggs', quantity: 1, unit: 'pc' },
      ],
    );
    expect(plan.items).toEqual([
      expect.objectContaining({ ingredientId: 'eggs', quantity: 3, unit: 'pc' }),
    ]);
    expect(plan.coveredByPantry).toEqual([
      { ingredientId: 'milk', name: 'milk', quantity: 600, unit: 'ml' },
    ]);
  });

  it('rounds covered amounts like amounts to buy', () => {
    const plan = buildShoppingPlan(
      [need({ ingredientId: 'garlic', unit: 'clove', quantity: 10 / 3 })],
      [{ ingredientId: 'garlic', quantity: 10, unit: 'clove' }],
    );
    expect(plan.coveredByPantry[0]).toMatchObject({ quantity: 4, unit: 'clove' });
  });

  it('ignores pantry stock in an incompatible unit', () => {
    const plan = buildShoppingPlan(
      [need({ ingredientId: 'spinach', unit: 'g', quantity: 200 })],
      [{ ingredientId: 'spinach', quantity: 1, unit: 'bunch' }],
    );
    expect(plan.items[0]).toMatchObject({ quantity: 200, unit: 'g' });
  });

  it('shares pantry stock between groups of the same ingredient', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'butter', unit: 'g', quantity: 150 }),
        need({ ingredientId: 'butter', unit: 'tbsp', quantity: 2 }),
      ],
      [{ ingredientId: 'butter', quantity: 100, unit: 'g' }],
    );
    const butter = plan.items.find((i) => i.unit === 'g');
    expect(butter?.quantity).toBe(50);
  });

  it('skips staples but reports them', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'salt', name: 'Salt', isStaple: true }),
        need({ ingredientId: 'salt', name: 'Salt', isStaple: true }),
        need({ ingredientId: 'oil', name: 'Olive oil', isStaple: true }),
      ],
      [],
    );
    expect(plan.items).toEqual([]);
    expect(plan.staplesSkipped).toEqual(['Olive oil', 'Salt']);
  });

  it('lists "as needed" ingredients only when nothing measured or stocked covers them', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'parsley', quantity: null, recipeTitle: 'Soup' }),
        need({ ingredientId: 'chilli', quantity: null }),
        need({ ingredientId: 'chilli', quantity: 2, unit: 'pc' }),
        need({ ingredientId: 'lime', quantity: null }),
      ],
      [{ ingredientId: 'lime', quantity: 2, unit: 'pc' }],
    );
    expect(plan.items.map((i) => [i.ingredientId, i.quantity])).toEqual([
      ['chilli', 2],
      ['parsley', null],
    ]);
  });

  it('sorts by aisle and then by name', () => {
    const plan = buildShoppingPlan(
      [
        need({ ingredientId: 'b', name: 'Yogurt', aisle: 'dairy_eggs' }),
        need({ ingredientId: 'a', name: 'Tomato', aisle: 'produce' }),
        need({ ingredientId: 'c', name: 'Apple', aisle: 'produce' }),
      ],
      [],
    );
    expect(plan.items.map((i) => i.name)).toEqual(['Apple', 'Tomato', 'Yogurt']);
  });
});
