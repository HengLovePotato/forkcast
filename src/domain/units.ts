/**
 * Units of measure used in recipes, the pantry and shopping lists.
 *
 * Quantities convert freely inside a dimension (mass ↔ mass, volume ↔ volume).
 * Countable units such as "clove" or "can" only add up with themselves.
 */
export const UNIT_CODES = [
  'g',
  'kg',
  'oz',
  'lb',
  'ml',
  'l',
  'tsp',
  'tbsp',
  'cup',
  'pc',
  'clove',
  'can',
  'bunch',
  'slice',
  'pinch',
  'pack',
] as const;

export type UnitCode = (typeof UNIT_CODES)[number];
export type Dimension = 'mass' | 'volume' | 'count' | 'other';

interface UnitDef {
  code: UnitCode;
  singular: string;
  plural: string;
  dimension: Dimension;
  /** How many base units (g, ml, pc) one of this unit is. */
  toBase: number;
  /** Show fractions like ½ instead of decimals. */
  fractional: boolean;
}

const def = (
  code: UnitCode,
  dimension: Dimension,
  toBase: number,
  singular: string,
  plural = singular,
  fractional = false,
): UnitDef => ({ code, dimension, toBase, singular, plural, fractional });

export const UNITS: Record<UnitCode, UnitDef> = {
  g: def('g', 'mass', 1, 'g'),
  kg: def('kg', 'mass', 1000, 'kg'),
  oz: def('oz', 'mass', 28.349523125, 'oz', 'oz', true),
  lb: def('lb', 'mass', 453.59237, 'lb', 'lb', true),
  ml: def('ml', 'volume', 1, 'ml'),
  l: def('l', 'volume', 1000, 'l'),
  tsp: def('tsp', 'volume', 4.92892159375, 'tsp', 'tsp', true),
  tbsp: def('tbsp', 'volume', 14.78676478125, 'tbsp', 'tbsp', true),
  cup: def('cup', 'volume', 236.5882365, 'cup', 'cups', true),
  pc: def('pc', 'count', 1, '', '', true),
  clove: def('clove', 'other', 1, 'clove', 'cloves', true),
  can: def('can', 'other', 1, 'can', 'cans', true),
  bunch: def('bunch', 'other', 1, 'bunch', 'bunches', true),
  slice: def('slice', 'other', 1, 'slice', 'slices', true),
  pinch: def('pinch', 'other', 1, 'pinch', 'pinches', true),
  pack: def('pack', 'other', 1, 'pack', 'packs', true),
};

export const UNIT_LABELS: Record<UnitCode, string> = {
  g: 'g',
  kg: 'kg',
  oz: 'oz',
  lb: 'lb',
  ml: 'ml',
  l: 'l',
  tsp: 'tsp',
  tbsp: 'tbsp',
  cup: 'cup',
  pc: 'pcs',
  clove: 'clove',
  can: 'can',
  bunch: 'bunch',
  slice: 'slice',
  pinch: 'pinch',
  pack: 'pack',
};

const EPSILON = 1e-9;

export function isUnitCode(value: unknown): value is UnitCode {
  return typeof value === 'string' && (UNIT_CODES as readonly string[]).includes(value);
}

/**
 * A key that is equal for two units exactly when their quantities can be added.
 * mass/volume/count share a key per dimension; "other" units only match themselves.
 */
export function dimensionKey(unit: UnitCode): string {
  const u = UNITS[unit];
  return u.dimension === 'other' ? `other:${u.code}` : u.dimension;
}

export function areCompatible(a: UnitCode, b: UnitCode): boolean {
  return dimensionKey(a) === dimensionKey(b);
}

/** The unit everything in a dimension is summed in when units differ. */
export function baseUnit(unit: UnitCode): UnitCode {
  const d = UNITS[unit].dimension;
  if (d === 'mass') return 'g';
  if (d === 'volume') return 'ml';
  if (d === 'count') return 'pc';
  return unit;
}

/** Convert a quantity; returns null when the units are not compatible. */
export function convert(quantity: number, from: UnitCode, to: UnitCode): number | null {
  if (from === to) return quantity;
  if (!areCompatible(from, to)) return null;
  return (quantity * UNITS[from].toBase) / UNITS[to].toBase;
}

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

/**
 * Pick a friendlier unit for metric amounts: 1500 g → 1.5 kg, 1200 ml → 1.2 l,
 * 0.4 kg → 400 g. Imperial and countable units are left alone.
 */
export function normalizeMetric(
  quantity: number,
  unit: UnitCode,
): { quantity: number; unit: UnitCode } {
  if (unit === 'g' && quantity >= 1000) return { quantity: quantity / 1000, unit: 'kg' };
  if (unit === 'ml' && quantity >= 1000) return { quantity: quantity / 1000, unit: 'l' };
  if (unit === 'kg' && quantity < 1) return { quantity: quantity * 1000, unit: 'g' };
  if (unit === 'l' && quantity < 1) return { quantity: quantity * 1000, unit: 'ml' };
  return { quantity, unit };
}

const FRACTIONS: Array<[number, string]> = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
];

/** Format a number for people: 1.5 → "1½" (fractional units) or "1.5". */
export function formatNumber(value: number, fractional = false): string {
  if (!Number.isFinite(value)) return '';
  if (fractional) {
    const whole = Math.floor(value + EPSILON);
    const rest = value - whole;
    if (rest < 0.02) return String(whole);
    if (rest > 0.98) return String(whole + 1);
    const match = FRACTIONS.find(([f]) => Math.abs(rest - f) < 0.02);
    if (match) return whole === 0 ? match[1] : `${whole}${match[1]}`;
  }
  const decimals = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  return String(roundTo(value, decimals));
}

/** "250 g", "1½ cups", "2 cloves", "3" (pieces have no label), "as needed". */
export function formatAmount(quantity: number | null, unit: UnitCode): string {
  if (quantity === null) return 'as needed';
  const u = UNITS[unit];
  const n = formatNumber(quantity, u.fractional);
  const label = Math.abs(quantity - 1) < EPSILON || quantity < 1 ? u.singular : u.plural;
  return label ? `${n} ${label}` : n;
}
