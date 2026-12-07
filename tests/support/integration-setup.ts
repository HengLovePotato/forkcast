import { afterAll, beforeEach } from 'vitest';
import { testDatabaseUrl } from './test-db';

process.env.DATABASE_URL = testDatabaseUrl();
process.env.AUTH_RATE_LIMIT ??= '1000';

const { closeDb, getDb } = await import('@/server/db/client');
const { sql } = await import('drizzle-orm');
const { authLimiter } = await import('@/server/auth/limiter');

beforeEach(async () => {
  await getDb().execute(
    sql`TRUNCATE users, sessions, ingredients, recipes, recipe_ingredients, meal_entries, pantry_items, shopping_lists, shopping_list_items RESTART IDENTITY CASCADE`,
  );
  authLimiter.reset();
});

afterAll(async () => {
  await closeDb();
});
