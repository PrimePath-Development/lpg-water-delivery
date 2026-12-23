import { drizzle, type NodePgClient, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import { databaseEnv, readEnv } from "@/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

/**
 * Opens a connection pool. App code should use getDb(), and query tenant
 * tables only inside withStation() so row-level security applies.
 */
export function createDb(
  connectionString: string,
  options: Omit<PoolConfig, "connectionString"> = {},
): { db: Database; close: () => Promise<void> } {
  const pool = new Pool({ connectionString, ...options });
  return { db: dbOn(pool), close: () => pool.end() };
}

/** Drizzle over a pool or one open connection, with the app's settings. */
export function dbOn(client: NodePgClient): Database {
  // Column names are snake_case in Postgres and camelCase in TypeScript.
  return drizzle({ client, schema, casing: "snake_case" });
}

let shared: Database | undefined;

/** The app's database, logged in as the app role from DATABASE_URL. */
export function getDb(): Database {
  shared ??= createDb(readEnv(databaseEnv).DATABASE_URL).db;
  return shared;
}
