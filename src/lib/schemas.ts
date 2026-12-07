/**
 * Request schemas shared by the API, the OpenAPI document and the browser forms.
 */
import { z } from 'zod';
import { AISLES } from '@/domain/aisles';
import { MEAL_SLOTS, MEAL_STATUSES } from '@/domain/meal-status';
import { UNIT_CODES } from '@/domain/units';
import { daysBetween, isIsoDate, isValidTimeZone } from '@/domain/week';

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const isoDate = z
  .string()
  .refine(isIsoDate, 'Use a date like 2026-12-08')
  .meta({ format: 'date', example: '2026-12-08' });

export const uuid = z.uuid('Invalid id');

export const unitSchema = z.enum(UNIT_CODES);
export const aisleSchema = z.enum(AISLES);
export const mealSlotSchema = z.enum(MEAL_SLOTS);
export const mealStatusSchema = z.enum(MEAL_STATUSES);

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254));
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const registerSchema = z
  .object({
    name: trimmed(1, 60, 'Name'),
    email,
    password,
    timeZone: z.string().refine(isValidTimeZone, 'Unknown time zone').optional(),
  })
  .meta({ id: 'RegisterInput' });

export const loginSchema = z
  .object({ email, password: z.string().min(1, 'Password is required').max(128) })
  .meta({ id: 'LoginInput' });

export const updateProfileSchema = z
  .object({
    name: trimmed(1, 60, 'Name'),
    householdSize: z.number().int().min(1).max(20),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]),
    timeZone: z.string().refine(isValidTimeZone, 'Unknown time zone'),
  })
  .partial()
  .meta({ id: 'UpdateProfileInput' });

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(128), newPassword: password })
  .meta({ id: 'ChangePasswordInput' });

const quantity = z.number().positive('Must be more than 0').max(100_000);

export const ingredientLineSchema = z
  .object({
    name: trimmed(1, 80, 'Ingredient'),
    quantity: quantity.nullable(),
    unit: unitSchema,
    note: z.string().trim().max(120).default(''),
  })
  .meta({ id: 'IngredientLineInput' });

const minutes = z.number().int().min(0).max(1440).nullable();

export const recipeInputSchema = z
  .object({
    title: trimmed(1, 120, 'Title'),
    description: z.string().trim().max(1000).default(''),
    servings: z.number().int().min(1).max(50),
    prepMinutes: minutes.default(null),
    cookMinutes: minutes.default(null),
    instructions: z.string().trim().max(10_000).default(''),
    tags: z
      .array(z.string().trim().toLowerCase().min(1).max(30))
      .max(12, 'At most 12 tags')
      .default([])
      .transform((tags) => [...new Set(tags)]),
    sourceUrl: z.url('Enter a full URL').max(500).nullable().default(null),
    isFavorite: z.boolean().default(false),
    ingredients: z
      .array(ingredientLineSchema)
      .min(1, 'Add at least one ingredient')
      .max(60, 'At most 60 ingredients'),
  })
  .meta({ id: 'RecipeInput' });

export const recipePatchSchema = z
  .object({
    title: trimmed(1, 120, 'Title'),
    description: z.string().trim().max(1000),
    servings: z.number().int().min(1).max(50),
    prepMinutes: minutes,
    cookMinutes: minutes,
    instructions: z.string().trim().max(10_000),
    tags: z
      .array(z.string().trim().toLowerCase().min(1).max(30))
      .max(12)
      .transform((tags) => [...new Set(tags)]),
    sourceUrl: z.url().max(500).nullable(),
    isFavorite: z.boolean(),
    ingredients: z.array(ingredientLineSchema).min(1).max(60),
  })
  .partial()
  .meta({ id: 'RecipePatch' });

export const recipeQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  tag: z.string().trim().toLowerCase().max(30).optional(),
  favorite: z.enum(['true', 'false']).optional(),
});

export const mealCreateSchema = z
  .object({
    recipeId: uuid,
    date: isoDate,
    slot: mealSlotSchema,
    servings: z.number().int().min(1).max(50),
    note: z.string().trim().max(200).default(''),
  })
  .meta({ id: 'MealInput' });

export const mealUpdateSchema = z
  .object({
    date: isoDate,
    slot: mealSlotSchema,
    servings: z.number().int().min(1).max(50),
    note: z.string().trim().max(200),
  })
  .partial()
  .meta({ id: 'MealPatch' });

export const mealTransitionSchema = z
  .object({ to: mealStatusSchema })
  .meta({ id: 'MealTransitionInput' });

const MAX_RANGE_DAYS = 62;

export const dateRangeQuerySchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((r) => r.to >= r.from, { message: '`to` must be on or after `from`', path: ['to'] })
  .refine((r) => daysBetween(r.from, r.to) <= MAX_RANGE_DAYS, {
    message: `Range can be at most ${MAX_RANGE_DAYS} days`,
    path: ['to'],
  });

export const pantryUpsertSchema = z
  .object({
    name: trimmed(1, 80, 'Ingredient'),
    quantity: z.number().min(0).max(100_000),
    unit: unitSchema,
    bestBefore: isoDate.nullable().default(null),
  })
  .meta({ id: 'PantryUpsertInput' });

export const pantryUpdateSchema = z
  .object({
    quantity: z.number().min(0).max(100_000),
    unit: unitSchema,
    bestBefore: isoDate.nullable(),
  })
  .partial()
  .meta({ id: 'PantryPatch' });

export const ingredientUpdateSchema = z
  .object({ name: trimmed(1, 80, 'Name'), aisle: aisleSchema, isStaple: z.boolean() })
  .partial()
  .meta({ id: 'IngredientPatch' });

const MAX_LIST_DAYS = 31;

export const listCreateSchema = z
  .object({
    name: z.string().trim().max(80).optional(),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine((r) => r.endDate >= r.startDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })
  .refine((r) => daysBetween(r.startDate, r.endDate) < MAX_LIST_DAYS, {
    message: `A list can cover at most ${MAX_LIST_DAYS} days`,
    path: ['endDate'],
  })
  .meta({ id: 'ShoppingListInput' });

export const listItemCreateSchema = z
  .object({
    name: trimmed(1, 80, 'Item'),
    quantity: quantity.nullable().default(null),
    unit: unitSchema.default('pc'),
  })
  .meta({ id: 'ShoppingItemInput' });

export const listItemUpdateSchema = z
  .object({
    name: trimmed(1, 80, 'Item'),
    quantity: quantity.nullable(),
    unit: unitSchema,
    checked: z.boolean(),
  })
  .partial()
  .meta({ id: 'ShoppingItemPatch' });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type RecipeInput = z.infer<typeof recipeInputSchema>;
export type RecipePatch = z.infer<typeof recipePatchSchema>;
export type IngredientLineInput = z.infer<typeof ingredientLineSchema>;
export type MealInput = z.infer<typeof mealCreateSchema>;
export type MealPatch = z.infer<typeof mealUpdateSchema>;
export type PantryUpsertInput = z.infer<typeof pantryUpsertSchema>;
export type PantryPatch = z.infer<typeof pantryUpdateSchema>;
export type IngredientPatch = z.infer<typeof ingredientUpdateSchema>;
export type ListCreateInput = z.infer<typeof listCreateSchema>;
export type ListItemInput = z.infer<typeof listItemCreateSchema>;
export type ListItemPatch = z.infer<typeof listItemUpdateSchema>;
