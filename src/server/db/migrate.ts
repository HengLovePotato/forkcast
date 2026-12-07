/**
 * Applies the SQL migrations in ./drizzle. Runs in production (Docker `migrate`
 * service) without drizzle-kit: `node --import tsx src/server/db/migrate.ts`.
 */
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeDb, getDb } from './client';

try {
  process.loadEnvFile();
} catch {
  // no .env file — rely on the real environment
}

async function main() {
  const started = Date.now();
  await migrate(getDb(), { migrationsFolder: 'drizzle' });
  console.log(`Migrations applied in ${Date.now() - started} ms`);
  await closeDb();
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
