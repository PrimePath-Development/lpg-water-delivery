import { randomUUID } from "node:crypto";
import { escapeIdentifier, type Client } from "pg";
import { dbOn } from "@/db/client";
import { fixtures } from "./tenant-fixtures";

// The tenant isolation check (CLAUDE.md rule 6, spec §16 "Tenancy").
//
// It finds every table with a station_id column, adds a row for station A
// and one for station B, then checks that station A can only read and change
// its own rows. Nothing is kept: the caller runs it inside a transaction and
// rolls it back, and every probe runs in a savepoint that is rolled back.

/** The tenant. Its policy matches `id` instead of `station_id`. */
export const TENANT_TABLE = "stations";

/**
 * Tables that hold no station's data, with the reason. A table that is not
 * listed here and has no station_id column fails the structure test.
 */
export const PLATFORM_TABLES: Record<string, string> = {};

const RLS_VIOLATION = "42501";

export interface TableShape {
  table: string;
  hasStationId: boolean;
  stationIdNotNull: boolean;
  stationIdReferencesStations: boolean;
  rlsEnabled: boolean;
  rlsForced: boolean;
  policies: number;
}

/** Every table in the public schema. Reads pg_catalog, so grants do not hide any. */
export async function tableShapes(client: Client): Promise<TableShape[]> {
  const { rows } = await client.query<TableShape>(`
    select c.relname as "table",
           a.attnum is not null as "hasStationId",
           coalesce(a.attnotnull, false) as "stationIdNotNull",
           exists (
             select 1 from pg_constraint f
             where f.conrelid = c.oid and f.contype = 'f'
               and f.confrelid = 'public.stations'::regclass
               and f.conkey = array[a.attnum]
           ) as "stationIdReferencesStations",
           c.relrowsecurity as "rlsEnabled",
           c.relforcerowsecurity as "rlsForced",
           (select count(*) from pg_policy p where p.polrelid = c.oid)::int as policies
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_attribute a
      on a.attrelid = c.oid and a.attname = 'station_id' and not a.attisdropped
    where n.nspname = 'public' and c.relkind in ('r', 'p')
    order by c.relname`);
  return rows;
}

/** Tables with a station_id column, plus stations itself. */
export async function isolatedTables(client: Client): Promise<string[]> {
  const shapes = await tableShapes(client);
  return shapes
    .filter((s) => s.hasStationId || s.table === TENANT_TABLE)
    .map((s) => s.table);
}

/** Problems with how each table is set up, as readable sentences. */
export function shapeProblems(shapes: TableShape[]): string[] {
  const problems: string[] = [];
  const names = new Set(shapes.map((s) => s.table));
  if (!names.has(TENANT_TABLE)) problems.push(`${TENANT_TABLE}: table is missing`);

  for (const s of shapes) {
    const isTenant = s.table === TENANT_TABLE;
    if (!isTenant && !s.hasStationId) {
      if (!(s.table in PLATFORM_TABLES)) {
        problems.push(
          `${s.table}: has no station_id column. Add stationColumns(), or list it in PLATFORM_TABLES with a reason`,
        );
      }
      continue;
    }
    if (!isTenant && !s.stationIdNotNull) problems.push(`${s.table}: station_id can be null`);
    if (!isTenant && !s.stationIdReferencesStations) {
      problems.push(`${s.table}: station_id does not reference stations`);
    }
    if (!s.rlsEnabled) problems.push(`${s.table}: row-level security is off`);
    if (!s.rlsForced) {
      problems.push(
        `${s.table}: row-level security is not forced. Add ALTER TABLE "${s.table}" FORCE ROW LEVEL SECURITY to its migration`,
      );
    }
    if (s.policies === 0) problems.push(`${s.table}: has no policy`);
    if (!isTenant && !(s.table in fixtures)) {
      problems.push(`${s.table}: has no fixture in tests/db/tenant-fixtures.ts`);
    }
  }
  for (const table of Object.keys(PLATFORM_TABLES)) {
    if (!names.has(table)) problems.push(`${table}: listed in PLATFORM_TABLES but does not exist`);
  }
  return problems;
}

/**
 * Runs the isolation check on every isolated table and returns what went
 * wrong, one sentence per problem, each starting with the table name.
 * Call it inside a transaction that the caller rolls back.
 */
export async function isolationProblems(client: Client): Promise<string[]> {
  const stationA = randomUUID();
  const stationB = randomUUID();
  const problems: string[] = [];

  for (const [station, label] of [
    [stationA, "A"],
    [stationB, "B"],
  ] as const) {
    await setStation(client, station);
    const added = await attempt(client, () =>
      client.query("insert into stations (id, name, slug) values ($1, $2, $3)", [
        station,
        `Isolation station ${label}`,
        `isolation-${station}`,
      ]),
    );
    if (!added.ok) {
      problems.push(`${TENANT_TABLE}: station ${label} cannot add itself (error ${added.code})`);
      return problems;
    }
  }
  problems.push(
    ...(await rowProblems(client, {
      table: TENANT_TABLE,
      stationColumn: "id",
      stationA,
      stationB,
      rowA: stationA,
      rowB: stationB,
    })),
  );

  const tables = (await isolatedTables(client)).filter((t) => t !== TENANT_TABLE);
  const db = dbOn(client);
  for (const table of tables) {
    const fixture = fixtures[table];
    if (!fixture) {
      problems.push(`${table}: has no fixture in tests/db/tenant-fixtures.ts`);
      continue;
    }
    const rows: string[] = [];
    for (const [station, label] of [
      [stationA, "A"],
      [stationB, "B"],
    ] as const) {
      await setStation(client, station);
      const added = await attempt(client, () => fixture(db, station));
      if (!added.ok) {
        problems.push(`${table}: station ${label} cannot add its own row (error ${added.code})`);
        break;
      }
      rows.push(added.value);
    }
    const [rowA, rowB] = rows;
    if (rowA === undefined || rowB === undefined) continue;
    problems.push(
      ...(await rowProblems(client, {
        table,
        stationColumn: "station_id",
        stationA,
        stationB,
        rowA,
        rowB,
      })),
    );
  }
  return problems;
}

interface RowCheck {
  table: string;
  /** The column that says which station a row belongs to. */
  stationColumn: "station_id" | "id";
  stationA: string;
  stationB: string;
  rowA: string;
  rowB: string;
}

/** Station A's view of one table that holds a row for A and a row for B. */
async function rowProblems(client: Client, check: RowCheck): Promise<string[]> {
  const { table, stationColumn, stationA, stationB, rowA, rowB } = check;
  const t = `public.${escapeIdentifier(table)}`;
  const col = escapeIdentifier(stationColumn);
  const problems: string[] = [];
  const say = (problem: string) => problems.push(`${table}: ${problem}`);

  await setStation(client, stationA);

  const read = await probe(client, `select id::text as id from ${t}`);
  if (!read.ok) {
    say(`station A cannot read the table (error ${read.code})`);
  } else {
    const ids = new Set(read.rows.map((r) => String(r.id)));
    if (!ids.has(rowA)) say("station A cannot read its own row");
    if (ids.has(rowB)) say("station A can read station B's row");
  }

  if (await hasPrivilege(client, table, "UPDATE")) {
    const update = await probe(client, `update ${t} set ${col} = ${col} where id = $1`, [rowB]);
    if (!update.ok) say(`changing station B's row gave error ${update.code} instead of changing nothing`);
    else if (update.rowCount > 0) say("station A can change station B's row");

    const move = await probe(client, `update ${t} set ${col} = $1 where id = $2`, [stationB, rowA]);
    if (move.ok && move.rowCount > 0) say("station A can move its own row to station B");
    else if (!move.ok && move.code !== RLS_VIOLATION) {
      say(`moving a row to station B gave error ${move.code} instead of being refused by row-level security`);
    }
  }

  if (await hasPrivilege(client, table, "DELETE")) {
    const remove = await probe(client, `delete from ${t} where id = $1`, [rowB]);
    if (!remove.ok) say(`deleting station B's row gave error ${remove.code} instead of deleting nothing`);
    else if (remove.rowCount > 0) say("station A can delete station B's row");
  }

  // Copy station A's row, give it a new id and station B as its station.
  // For stations itself the new id is the new station.
  const fresh = randomUUID();
  const changes =
    stationColumn === "id" ? { id: fresh } : { id: fresh, station_id: stationB };
  const insert = await probe(
    client,
    `insert into ${t}
     select (jsonb_populate_record(null::${t}, to_jsonb(src) || $1::jsonb)).*
     from ${t} src where src.id = $2`,
    [JSON.stringify(changes), rowA],
  );
  if (insert.ok && insert.rowCount > 0) say("station A can add a row for another station");
  else if (!insert.ok && insert.code !== RLS_VIOLATION) {
    say(`adding a row for another station gave error ${insert.code} instead of being refused by row-level security`);
  }

  await setStation(client, null);
  const unset = await probe(client, `select count(*)::int as n from ${t}`);
  if (!unset.ok) say(`reading with no station set gave error ${unset.code} instead of no rows`);
  else if (Number(unset.rows[0]?.n) !== 0) say("rows are visible with no station set");

  return problems;
}

/** Sets app.station_id until the end of the current transaction, as withStation() does. */
async function setStation(client: Client, stationId: string | null): Promise<void> {
  await client.query("select set_config('app.station_id', $1, true)", [stationId ?? ""]);
}

async function hasPrivilege(client: Client, table: string, privilege: string): Promise<boolean> {
  const { rows } = await client.query<{ allowed: boolean }>(
    "select has_table_privilege(current_user, $1, $2) as allowed",
    [`public.${escapeIdentifier(table)}`, privilege],
  );
  return rows[0]?.allowed === true;
}

type Probe =
  | { ok: true; rowCount: number; rows: Record<string, unknown>[] }
  | { ok: false; code: string | undefined };

/** Runs one statement and undoes it, whether it worked or not. */
async function probe(client: Client, text: string, values: unknown[] = []): Promise<Probe> {
  await client.query("savepoint isolation_probe");
  try {
    const result = await client.query(text, values);
    return { ok: true, rowCount: result.rowCount ?? 0, rows: result.rows };
  } catch (error) {
    return { ok: false, code: errorCode(error) };
  } finally {
    await client.query("rollback to savepoint isolation_probe");
  }
}

type Attempt<T> = { ok: true; value: T } | { ok: false; code: string | undefined };

/** Runs `work` and keeps what it did if it worked. A failure does not end the transaction. */
async function attempt<T>(client: Client, work: () => Promise<T>): Promise<Attempt<T>> {
  await client.query("savepoint isolation_attempt");
  try {
    const value = await work();
    await client.query("release savepoint isolation_attempt");
    return { ok: true, value };
  } catch (error) {
    await client.query("rollback to savepoint isolation_attempt");
    return { ok: false, code: errorCode(error) };
  }
}

/** The Postgres error code, which Drizzle keeps on the cause. */
function errorCode(error: unknown): string | undefined {
  let current: unknown = error;
  while (current && typeof current === "object") {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}
