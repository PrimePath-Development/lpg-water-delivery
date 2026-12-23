import { randomUUID } from "node:crypto";
import type { Database } from "@/db/client";
import { zones } from "@/db/schema";

// One way to add a valid row to each station-owned table, for the isolation
// check in isolation.ts. Every table with a station_id column needs an entry
// here: the structure test fails without one.

/**
 * Adds one row that belongs to `stationId` and returns its id. It runs with
 * app.station_id already set to that station. A fixture may add the rows it
 * depends on, such as a customer for an order, through the other fixtures.
 */
export type Fixture = (db: Database, stationId: string) => Promise<string>;

export const fixtures: Record<string, Fixture> = {
  zones: async (db, stationId) =>
    firstId(
      await db
        .insert(zones)
        .values({ stationId, name: `Zone ${randomUUID()}`, deliveryDays: [1, 4] })
        .returning({ id: zones.id }),
    ),
};

function firstId(rows: { id: string }[]): string {
  const row = rows[0];
  if (!row) throw new Error("The insert returned no row");
  return row.id;
}
