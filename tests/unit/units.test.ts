import { describe, expect, it } from 'vitest';
import {
  areCompatible,
  baseUnit,
  convert,
  dimensionKey,
  formatAmount,
  formatNumber,
  isUnitCode,
  normalizeMetric,
} from '@/domain/units';

describe('units', () => {
  it('recognises unit codes', () => {
    expect(isUnitCode('tbsp')).toBe(true);
    expect(isUnitCode('gallon')).toBe(false);
    expect(isUnitCode(3)).toBe(false);
  });

  it('converts within a dimension', () => {
    expect(convert(1.5, 'kg', 'g')).toBe(1500);
    expect(convert(1, 'lb', 'g')).toBeCloseTo(453.592, 3);
    expect(convert(3, 'tsp', 'tbsp')).toBeCloseTo(1, 6);
    expect(convert(2, 'cup', 'ml')).toBeCloseTo(473.18, 2);
  });

  it('refuses to convert between dimensions or named units', () => {
    expect(convert(1, 'g', 'ml')).toBeNull();
    expect(convert(1, 'clove', 'pc')).toBeNull();
    expect(convert(2, 'can', 'can')).toBe(2);
  });

  it('builds dimension keys so only addable units match', () => {
    expect(dimensionKey('g')).toBe(dimensionKey('lb'));
    expect(dimensionKey('clove')).not.toBe(dimensionKey('can'));
    expect(areCompatible('ml', 'cup')).toBe(true);
    expect(areCompatible('pc', 'g')).toBe(false);
  });

  it('knows the base unit of each dimension', () => {
    expect(baseUnit('kg')).toBe('g');
    expect(baseUnit('tbsp')).toBe('ml');
    expect(baseUnit('pc')).toBe('pc');
    expect(baseUnit('bunch')).toBe('bunch');
  });

  it('normalises metric amounts to friendlier units', () => {
    expect(normalizeMetric(1500, 'g')).toEqual({ quantity: 1.5, unit: 'kg' });
    expect(normalizeMetric(1200, 'ml')).toEqual({ quantity: 1.2, unit: 'l' });
    expect(normalizeMetric(0.25, 'kg')).toEqual({ quantity: 250, unit: 'g' });
    expect(normalizeMetric(3, 'cup')).toEqual({ quantity: 3, unit: 'cup' });
  });

  it('formats numbers with fractions for kitchen units', () => {
    expect(formatNumber(1.5, true)).toBe('1½');
    expect(formatNumber(0.25, true)).toBe('¼');
    expect(formatNumber(2 / 3, true)).toBe('⅔');
    expect(formatNumber(2.999, true)).toBe('3');
    expect(formatNumber(1.3, true)).toBe('1.3');
    expect(formatNumber(123.456)).toBe('123');
    expect(formatNumber(12.345)).toBe('12.3');
  });

  it('formats amounts with singular and plural labels', () => {
    expect(formatAmount(250, 'g')).toBe('250 g');
    expect(formatAmount(1.5, 'cup')).toBe('1½ cups');
    expect(formatAmount(1, 'cup')).toBe('1 cup');
    expect(formatAmount(0.5, 'cup')).toBe('½ cup');
    expect(formatAmount(2, 'clove')).toBe('2 cloves');
    expect(formatAmount(3, 'pc')).toBe('3');
    expect(formatAmount(null, 'pc')).toBe('as needed');
  });
});
