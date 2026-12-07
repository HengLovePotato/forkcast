import { describe, expect, it } from 'vitest';
import { scaleFactor, scaleQuantity } from '@/domain/scaling';

describe('scaling', () => {
  it('scales quantities to the servings being cooked', () => {
    expect(scaleQuantity(200, 4, 2)).toBe(100);
    expect(scaleQuantity(1, 3, 4)).toBe(1.333);
    expect(scaleQuantity(null, 4, 8)).toBeNull();
  });

  it('rejects non-positive servings', () => {
    expect(() => scaleQuantity(1, 0, 2)).toThrow(RangeError);
    expect(() => scaleQuantity(1, 2, 0)).toThrow(RangeError);
    expect(() => scaleFactor(-1, 2)).toThrow(RangeError);
  });

  it('computes the scale factor', () => {
    expect(scaleFactor(4, 6)).toBe(1.5);
  });
});
