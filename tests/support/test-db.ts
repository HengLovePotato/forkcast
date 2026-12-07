export function testDatabaseUrl(): string {
  try {
    process.loadEnvFile();
  } catch {
    // CI sets the variables directly
  }
  const url =
    process.env.TEST_DATABASE_URL ?? 'postgresql://forkcast:forkcast@localhost:5432/forkcast_test';
  const name = new URL(url).pathname.slice(1);
  if (!name.includes('test')) {
    throw new Error(
      `Refusing to run integration tests against "${name}": the name must contain "test".`,
    );
  }
  return url;
}
