import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  pgPolicy,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { stations } from "./stations";

// Every table that holds a station's data (CLAUDE.md rule 6) is built from
// these helpers:
//
//   export const things = pgTable("things", { ...stationColumns(), ... },
//     (t) => [...stationRules("things", t), ...]);
//
// A column that points at another station table uses sameStation(), never
// .references(). Then run pnpm db:generate, force row-level security on the
// new table in a migration, and add a fixture in tests/db/tenant-fixtures.ts.
// The tenant isolation test fails until all of this is done.

/** The columns every station-owned table starts with (spec §6). */
export function stationColumns() {
  return {
    id: uuid().primaryKey().defaultRandom(),
    stationId: uuid()
      .notNull()
      .references(() => stations.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // The user who made the row. Empty when a customer or a job made it. The
    // foreign key to users arrives with logins in 0.8.
    createdBy: uuid(),
  };
}

/**
 * The policy that keeps a station's rows to itself, and the (station_id, id)
 * key that sameStation() references point at.
 */
export function stationRules(table: string, t: { id: AnyPgColumn; stationId: AnyPgColumn }) {
  return [
    pgPolicy("station_isolation", {
      for: "all",
      using: sql`station_id = current_station_id()`,
      withCheck: sql`station_id = current_station_id()`,
    }),
    unique(`${table}_station_id_id_unique`).on(t.stationId, t.id),
  ];
}

/**
 * A reference to a row of another station table that must belong to the same
 * station. Foreign keys skip row-level security, so a plain one would let a
 * row point at another station's row. A null `column` is allowed.
 */
export function sameStation(
  name: string,
  columns: [stationId: AnyPgColumn, column: AnyPgColumn],
  target: [stationId: AnyPgColumn, id: AnyPgColumn],
) {
  return foreignKey({ name, columns, foreignColumns: target });
}

/** A check that `column` is null or one of `values`, which are constants from code. */
export function oneOf(name: string, column: AnyPgColumn, values: readonly string[]) {
  const list = values.map((v) => `'${v.replaceAll("'", "''")}'`).join(", ");
  return check(name, sql`${column} in (${sql.raw(list)})`);
}
