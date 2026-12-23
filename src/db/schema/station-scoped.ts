import { sql } from "drizzle-orm";
import { pgPolicy, timestamp, uuid } from "drizzle-orm/pg-core";
import { stations } from "./stations";

// Every table that holds a station's data (CLAUDE.md rule 6) is built from
// these two helpers:
//
//   export const things = pgTable("things", { ...stationColumns(), ... },
//     (t) => [stationIsolation(), ...]);
//
// Then run pnpm db:generate, add FORCE ROW LEVEL SECURITY for the new table
// to the generated migration, and add a fixture in tests/db/tenant-fixtures.ts.
// The tenant isolation test fails until all three are done.

/**
 * The columns every station-owned table starts with (spec §6). created_by
 * arrives with logins in 0.8.
 */
export function stationColumns() {
  return {
    id: uuid().primaryKey().defaultRandom(),
    stationId: uuid()
      .notNull()
      .references(() => stations.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  };
}

/** A row is visible and writable only inside its own station's withStation(). */
export function stationIsolation() {
  return pgPolicy("station_isolation", {
    for: "all",
    using: sql`station_id = current_station_id()`,
    withCheck: sql`station_id = current_station_id()`,
  });
}
