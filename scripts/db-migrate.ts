// pnpm db:migrate — applies pending migrations as the owner role.

import { runMigrations } from "@/db/migrate";
import { databaseName } from "@/db/url";
import { loadLocalEnvFile, migrationEnv, readEnv } from "@/env";
import { reportFailure } from "./report-failure";

async function main(): Promise<void> {
  loadLocalEnvFile();
  const { DATABASE_MIGRATION_URL } = readEnv(migrationEnv);
  await runMigrations(DATABASE_MIGRATION_URL);
  console.log(`Migrations applied to ${databaseName(DATABASE_MIGRATION_URL)}.`);
}

main().catch(reportFailure);
