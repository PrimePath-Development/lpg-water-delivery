import { Client } from "pg";
import type {} from "vitest";
import type { TestProject } from "vitest/node";
import { runMigrations } from "@/db/migrate";
import { databaseName, testDatabaseUrl } from "@/db/url";
import { databaseEnv, loadLocalEnvFile, migrationEnv, readEnv } from "@/env";

// Before the database tests: wipe the test database and run every migration
// on it, so each run proves migrations work on an empty database.

declare module "vitest" {
  export interface ProvidedContext {
    testDatabase: { appUrl: string; ownerUrl: string };
  }
}

export default async function setup(project: TestProject): Promise<void> {
  loadLocalEnvFile();
  let urls: { DATABASE_URL: string; DATABASE_MIGRATION_URL: string };
  try {
    urls = { ...readEnv(databaseEnv), ...readEnv(migrationEnv) };
  } catch (error) {
    throw new Error(
      `${(error as Error).message}\nDatabase tests need .env (see README). ` +
        "To run only the other tests: pnpm test --project unit",
    );
  }

  const appUrl = testDatabaseUrl(urls.DATABASE_URL);
  const ownerUrl = testDatabaseUrl(urls.DATABASE_MIGRATION_URL);

  // Never wipe a real database.
  const name = databaseName(ownerUrl);
  if (!name.endsWith("_test") || databaseName(appUrl) !== name) {
    throw new Error(`Refusing to reset ${name}: test databases must end in _test.`);
  }

  try {
    await resetDatabase(ownerUrl);
    await runMigrations(ownerUrl);
  } catch (error) {
    throw new Error(
      `Could not prepare the test database ${name}: ${(error as Error).message}\n` +
        "Run pnpm db:setup once first (see README). " +
        "To run only the other tests: pnpm test --project unit",
      { cause: error },
    );
  }
  project.provide("testDatabase", { appUrl, ownerUrl });
}

async function resetDatabase(ownerUrl: string): Promise<void> {
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await client.query(
      "drop schema if exists drizzle cascade; drop schema if exists public cascade; create schema public;",
    );
  } finally {
    await client.end();
  }
}
