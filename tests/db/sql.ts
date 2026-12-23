import { Client, escapeIdentifier } from "pg";

// Small helpers for database tests that talk to Postgres directly, as the
// app role or the owner, inside transactions that are rolled back.

/**
 * The SQLSTATE for "insufficient privilege". Postgres uses it when row-level
 * security refuses a row or a role lacks a privilege, and the append-only
 * trigger uses it too (migration 0004).
 */
export const REFUSED = "42501";

export async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

/** Runs `work` in a transaction and always rolls it back. */
export async function rolledBack<T>(client: Client, work: () => Promise<T>): Promise<T> {
  await client.query("begin");
  try {
    return await work();
  } finally {
    await client.query("rollback");
  }
}

/** Sets app.station_id until the end of the current transaction, as withStation() does. */
export async function setStation(client: Client, stationId: string | null): Promise<void> {
  await client.query("select set_config('app.station_id', $1, true)", [stationId ?? ""]);
}

/** Adds a station with this id. Sets app.station_id to it first, as the policy requires. */
export async function addStation(client: Client, stationId: string, name: string): Promise<void> {
  await setStation(client, stationId);
  await client.query("insert into stations (id, name, slug) values ($1, $2, $3)", [
    stationId,
    name,
    `test-${stationId}`,
  ]);
}

export async function hasPrivilege(
  client: Client,
  table: string,
  privilege: string,
): Promise<boolean> {
  const { rows } = await client.query<{ allowed: boolean }>(
    "select has_table_privilege(current_user, $1, $2) as allowed",
    [`public.${escapeIdentifier(table)}`, privilege],
  );
  return rows[0]?.allowed === true;
}

export type Probe =
  | { ok: true; rowCount: number; rows: Record<string, unknown>[] }
  | { ok: false; code: string | undefined };

/** Runs one statement and undoes it, whether it worked or not. */
export async function probe(client: Client, text: string, values: unknown[] = []): Promise<Probe> {
  await client.query("savepoint test_probe");
  try {
    const result = await client.query(text, values);
    return { ok: true, rowCount: result.rowCount ?? 0, rows: result.rows };
  } catch (error) {
    return { ok: false, code: errorCode(error) };
  } finally {
    await client.query("rollback to savepoint test_probe");
  }
}

export type Attempt<T> = { ok: true; value: T } | { ok: false; code: string | undefined };

/** Runs `work` and keeps what it did if it worked. A failure does not end the transaction. */
export async function attempt<T>(client: Client, work: () => Promise<T>): Promise<Attempt<T>> {
  await client.query("savepoint test_attempt");
  try {
    const value = await work();
    await client.query("release savepoint test_attempt");
    return { ok: true, value };
  } catch (error) {
    await client.query("rollback to savepoint test_attempt");
    return { ok: false, code: errorCode(error) };
  }
}

/** The Postgres error code, which Drizzle keeps on the cause. */
export function errorCode(error: unknown): string | undefined {
  let current: unknown = error;
  while (current && typeof current === "object") {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}
