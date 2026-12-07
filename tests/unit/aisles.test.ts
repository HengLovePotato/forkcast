import { describe, expect, it } from 'vitest';
import { AISLES, aisleRank, guessAisle } from '@/domain/aisles';

describe('guessAisle', () => {
  it.each([
    ['Red onion', 'produce'],
    ['Chicken thighs', 'meat_seafood'],
    ['Greek yogurt', 'dairy_eggs'],
    ['Wholemeal bread', 'bakery'],
    ['Basmati rice', 'pantry'],
    ['Ground cumin', 'spices'],
    ['Black pepper', 'spices'],
    ['Red bell pepper', 'produce'],
    ['Eggplant', 'produce'],
    ['Fish sauce', 'pantry'],
    ['Chicken stock', 'pantry'],
    ['Coconut milk', 'pantry'],
    ['Chickpeas', 'pantry'],
    ['Frozen peas', 'frozen'],
    ['Vanilla ice cream', 'frozen'],
    ['Chia seeds', 'pantry'],
    ['Roasted peanuts', 'pantry'],
    ['Hummus', 'dairy_eggs'],
    ['Ikan bilis', 'meat_seafood'],
    ['Pandan leaves', 'produce'],
    ['Kitchen paper', 'household'],
    ['Dragon fruit', 'other'],
  ])('%s → %s', (name, aisle) => {
    expect(guessAisle(name)).toBe(aisle);
  });

  it('orders aisles the way a store is walked', () => {
    expect(aisleRank('produce')).toBe(0);
    expect(aisleRank('other')).toBe(AISLES.length - 1);
  });
});
