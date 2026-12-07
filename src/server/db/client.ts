import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;
/** A database handle or an open transaction — services accept either. */
export type Executor = Database | Parameters<Parameters<Database['transaction']>[0]>[0];

const globalForDb = globalThis as unknown as { forkcastPool?: Pool; forkcastDb?: Database };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and adjust it.');
  }
  return new Pool({ connectionString, max: Number(process.env.DB_POOL_MAX ?? 10) });
}

/** Lazily created so importing a module never opens a connection (e.g. during `next build`). */
export function getDb(): Database {
  if (!globalForDb.forkcastDb) {
    globalForDb.forkcastPool = createPool();
    globalForDb.forkcastDb = drizzle(globalForDb.forkcastPool, { schema, casing: 'snake_case' });
  }
  return globalForDb.forkcastDb;
}

export async function closeDb(): Promise<void> {
  await globalForDb.forkcastPool?.end();
  globalForDb.forkcastPool = undefined;
  globalForDb.forkcastDb = undefined;
}

export { schema };
