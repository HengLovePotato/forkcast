import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { AISLES } from '@/domain/aisles';
import { MEAL_SLOTS, MEAL_STATUSES } from '@/domain/meal-status';
import type { PantryDeduction } from '@/domain/pantry';
import { UNIT_CODES } from '@/domain/units';

export const aisleEnum = pgEnum('aisle', AISLES);
export const unitEnum = pgEnum('unit', UNIT_CODES);
export const mealSlotEnum = pgEnum('meal_slot', MEAL_SLOTS);
export const mealStatusEnum = pgEnum('meal_status', MEAL_STATUSES);
export const listStatusEnum = pgEnum('shopping_list_status', ['active', 'completed']);
export const listItemSourceEnum = pgEnum('shopping_item_source', ['generated', 'manual']);

const quantity = (name: string) => numeric(name, { precision: 12, scale: 3, mode: 'number' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    householdSize: smallint('household_size').notNull().default(2),
    weekStartsOn: smallint('week_starts_on').notNull().default(1),
    timeZone: text('time_zone').notNull().default('UTC'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('users_email_key').on(t.email),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
    check('users_household_size_range', sql`${t.householdSize} between 1 and 20`),
    check('users_week_starts_on_range', sql`${t.weekStartsOn} in (0, 1)`),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    userAgent: text('user_agent'),
  },
  (t) => [
    uniqueIndex('sessions_token_hash_key').on(t.tokenHash),
    index('sessions_user_id_idx').on(t.userId),
  ],
);

export const ingredients = pgTable(
  'ingredients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Lower-cased, whitespace-collapsed name used to find duplicates. */
    nameKey: text('name_key').notNull(),
    aisle: aisleEnum('aisle').notNull().default('other'),
    isStaple: boolean('is_staple').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('ingredients_user_name_key').on(t.userId, t.nameKey)],
);

export const recipes = pgTable(
  'recipes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    servings: smallint('servings').notNull(),
    prepMinutes: smallint('prep_minutes'),
    cookMinutes: smallint('cook_minutes'),
    instructions: text('instructions').notNull().default(''),
    tags: text('tags')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    sourceUrl: text('source_url'),
    isFavorite: boolean('is_favorite').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('recipes_user_title_idx').on(t.userId, t.title),
    check('recipes_servings_range', sql`${t.servings} between 1 and 50`),
    check(
      'recipes_minutes_nonnegative',
      sql`coalesce(${t.prepMinutes}, 0) >= 0 and coalesce(${t.cookMinutes}, 0) >= 0`,
    ),
  ],
);

export const recipeIngredients = pgTable(
  'recipe_ingredients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    recipeId: uuid('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    // NO ACTION + DEFERRABLE INITIALLY DEFERRED (added by hand in drizzle/0001_*.sql):
    // checked at commit, so deleting a user can cascade through recipes before their
    // ingredients go, while deleting an ingredient a recipe still uses is refused.
    ingredientId: uuid('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'no action' }),
    position: smallint('position').notNull(),
    quantity: quantity('quantity'),
    unit: unitEnum('unit').notNull().default('pc'),
    note: text('note').notNull().default(''),
  },
  (t) => [
    uniqueIndex('recipe_ingredients_recipe_position_key').on(t.recipeId, t.position),
    index('recipe_ingredients_ingredient_idx').on(t.ingredientId),
    check('recipe_ingredients_quantity_positive', sql`${t.quantity} is null or ${t.quantity} > 0`),
  ],
);

export const mealEntries = pgTable(
  'meal_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipeId: uuid('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    slot: mealSlotEnum('slot').notNull(),
    servings: smallint('servings').notNull(),
    status: mealStatusEnum('status').notNull().default('planned'),
    note: text('note').notNull().default(''),
    /** What cooking took out of the pantry, so undo can put it back exactly. */
    pantryDeductions: jsonb('pantry_deductions').$type<PantryDeduction[]>().notNull().default([]),
    cookedAt: timestamp('cooked_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('meal_entries_user_date_idx').on(t.userId, t.date),
    index('meal_entries_recipe_idx').on(t.recipeId),
    check('meal_entries_servings_range', sql`${t.servings} between 1 and 50`),
  ],
);

export const pantryItems = pgTable(
  'pantry_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ingredientId: uuid('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    quantity: quantity('quantity').notNull(),
    unit: unitEnum('unit').notNull(),
    bestBefore: date('best_before', { mode: 'string' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('pantry_items_user_ingredient_key').on(t.userId, t.ingredientId),
    index('pantry_items_best_before_idx').on(t.userId, t.bestBefore),
    check('pantry_items_quantity_nonnegative', sql`${t.quantity} >= 0`),
  ],
);

export interface ShoppingListSummary {
  mealCount: number;
  coveredByPantry: Array<{ name: string; quantity: number; unit: (typeof UNIT_CODES)[number] }>;
  staplesSkipped: string[];
}

export const shoppingLists = pgTable(
  'shopping_lists',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }).notNull(),
    status: listStatusEnum('status').notNull().default('active'),
    summary: jsonb('summary')
      .$type<ShoppingListSummary>()
      .notNull()
      .default({ mealCount: 0, coveredByPantry: [], staplesSkipped: [] }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('shopping_lists_user_status_idx').on(t.userId, t.status),
    check('shopping_lists_range', sql`${t.endDate} >= ${t.startDate}`),
  ],
);

export const shoppingListItems = pgTable(
  'shopping_list_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listId: uuid('list_id')
      .notNull()
      .references(() => shoppingLists.id, { onDelete: 'cascade' }),
    ingredientId: uuid('ingredient_id').references(() => ingredients.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    aisle: aisleEnum('aisle').notNull().default('other'),
    quantity: quantity('quantity'),
    unit: unitEnum('unit').notNull().default('pc'),
    checked: boolean('checked').notNull().default(false),
    source: listItemSourceEnum('source').notNull().default('generated'),
    recipes: text('recipes')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    position: integer('position').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('shopping_list_items_list_idx').on(t.listId, t.position),
    check('shopping_list_items_quantity_positive', sql`${t.quantity} is null or ${t.quantity} > 0`),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  recipes: many(recipes),
  sessions: many(sessions),
}));

export const recipesRelations = relations(recipes, ({ one, many }) => ({
  user: one(users, { fields: [recipes.userId], references: [users.id] }),
  ingredients: many(recipeIngredients),
  meals: many(mealEntries),
}));

export const recipeIngredientsRelations = relations(recipeIngredients, ({ one }) => ({
  recipe: one(recipes, { fields: [recipeIngredients.recipeId], references: [recipes.id] }),
  ingredient: one(ingredients, {
    fields: [recipeIngredients.ingredientId],
    references: [ingredients.id],
  }),
}));

export const ingredientsRelations = relations(ingredients, ({ many }) => ({
  recipeIngredients: many(recipeIngredients),
  pantryItems: many(pantryItems),
}));

export const mealEntriesRelations = relations(mealEntries, ({ one }) => ({
  recipe: one(recipes, { fields: [mealEntries.recipeId], references: [recipes.id] }),
}));

export const pantryItemsRelations = relations(pantryItems, ({ one }) => ({
  ingredient: one(ingredients, {
    fields: [pantryItems.ingredientId],
    references: [ingredients.id],
  }),
}));

export const shoppingListsRelations = relations(shoppingLists, ({ many }) => ({
  items: many(shoppingListItems),
}));

export const shoppingListItemsRelations = relations(shoppingListItems, ({ one }) => ({
  list: one(shoppingLists, { fields: [shoppingListItems.listId], references: [shoppingLists.id] }),
}));

export type User = typeof users.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type Ingredient = typeof ingredients.$inferSelect;
export type MealEntry = typeof mealEntries.$inferSelect;
export type PantryItem = typeof pantryItems.$inferSelect;
export type ShoppingList = typeof shoppingLists.$inferSelect;
export type ShoppingListItem = typeof shoppingListItems.$inferSelect;
