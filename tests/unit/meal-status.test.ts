import { describe, expect, it } from 'vitest';
import { allowedTransitions, canTransition } from '@/domain/meal-status';

describe('meal status machine', () => {
  it('lets planned meals be cooked or skipped', () => {
    expect(allowedTransitions('planned')).toEqual(['cooked', 'skipped']);
  });

  it('only lets cooked and skipped meals go back to planned', () => {
    expect(canTransition('cooked', 'planned')).toBe(true);
    expect(canTransition('skipped', 'planned')).toBe(true);
    expect(canTransition('cooked', 'skipped')).toBe(false);
    expect(canTransition('skipped', 'cooked')).toBe(false);
  });

  it('rejects no-op transitions', () => {
    expect(canTransition('planned', 'planned')).toBe(false);
    expect(canTransition('cooked', 'cooked')).toBe(false);
  });
});
