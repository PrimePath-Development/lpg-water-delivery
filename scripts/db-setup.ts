// pnpm db:setup — one-time setup of the Postgres roles and databases, on a
// developer's machine or in CI. Needs a superuser login in DATABASE_ADMIN_URL.
// Safe to run again: it updates passwords and fixes privileges.
//
// It never prints a password, and it refuses to take over a database that
// already holds tables owned by someone else.

import { Client, escapeIdentifier, escapeLiteral } from "pg";
import { APP_ROLE, OWNER_ROLE } from "@/db/roles";
import { databaseName, loginOf, withDatabaseName } from "@/db/url";
import { adminEnv, databaseEnv, loadLocalEnvFile, migrationEnv, readEnv } from "@/env";
import { reportFailure } from "./report-failure";

const LIMITED = "NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS";

async function main(): Promise<void> {
  loadLocalEnvFile();
  const { DATABASE_ADMIN_URL } = readEnv(adminEnv);
  const { DATABASE_URL } = readEnv(databaseEnv);
  const { DATABASE_MIGRATION_URL } = readEnv(migrationEnv);

  const app = loginOf(DATABASE_URL);
  const owner = loginOf(DATABASE_MIGRATION_URL);
  if (app.user !== APP_ROLE) fail(`DATABASE_URL must log in as ${APP_ROLE}.`);
  if (owner.user !== OWNER_ROLE) fail(`DATABASE_MIGRATION_URL must log in as ${OWNER_ROLE}.`);
  if (!app.password || !owner.password) fail("DATABASE_URL and DATABASE_MIGRATION_URL need passwords.");

  const name = databaseName(DATABASE_URL);
  if (databaseName(DATABASE_MIGRATION_URL) !== name) {
    fail("DATABASE_URL and DATABASE_MIGRATION_URL must point at the same database.");
  }
  const databases = [name, `${name}_test`];

  const admin = new Client({ connectionString: DATABASE_ADMIN_URL });
  await admin.connect();
  try {
    await upsertRole(admin, OWNER_ROLE, owner.password);
    await upsertRole(admin, APP_ROLE, app.password);
    for (const database of databases) {
      await prepareDatabase(admin, DATABASE_ADMIN_URL, database);
    }
  } finally {
    await admin.end();
  }

  console.log(`Roles ${OWNER_ROLE} and ${APP_ROLE} are ready.`);
  console.log(`Databases ${databases.join(" and ")} are ready. Next: pnpm db:migrate`);
}

async function upsertRole(admin: Client, role: string, password: string): Promise<void> {
  const { rowCount } = await admin.query("select 1 from pg_roles where rolname = $1", [role]);
  const verb = rowCount ? "ALTER" : "CREATE";
  await admin.query(
    `${verb} ROLE ${escapeIdentifier(role)} WITH LOGIN ${LIMITED} PASSWORD ${escapeLiteral(password)}`,
  );
}

async function prepareDatabase(admin: Client, adminUrl: string, database: string): Promise<void> {
  const db = escapeIdentifier(database);
  const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [database]);

  if (!rowCount) {
    await admin.query(`CREATE DATABASE ${db} OWNER ${escapeIdentifier(OWNER_ROLE)}`);
  } else {
    await refuseIfTakenOver(adminUrl, database);
    await admin.query(`ALTER DATABASE ${db} OWNER TO ${escapeIdentifier(OWNER_ROLE)}`);
  }

  // Only the owner and the app role may connect. The app role gets no
  // other database rights; table rights come from the first migration.
  await admin.query(`REVOKE ALL ON DATABASE ${db} FROM PUBLIC`);
  await admin.query(`GRANT CONNECT ON DATABASE ${db} TO ${escapeIdentifier(APP_ROLE)}`);
}

async function refuseIfTakenOver(adminUrl: string, database: string): Promise<void> {
  const client = new Client({ connectionString: withDatabaseName(adminUrl, database) });
  await client.connect();
  try {
    const { rows } = await client.query<{ count: string }>(
      `select count(*) from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
        where n.nspname not in ('pg_catalog', 'information_schema')
          and n.nspname not like 'pg\\_toast%'
          and pg_get_userbyid(c.relowner) <> $1`,
      [OWNER_ROLE],
    );
    if (Number(rows[0]?.count) > 0) {
      fail(
        `Database ${database} already has tables or other objects not owned by ${OWNER_ROLE}. ` +
          "Setup will not change it. Use an empty database.",
      );
    }
  } finally {
    await client.end();
  }
}

function fail(message: string): never {
  throw new Error(message);
}

main().catch(reportFailure);
