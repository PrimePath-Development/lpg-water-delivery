import { sql } from "drizzle-orm";
import type { Database } from "./client";

export type StationTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `work` in a transaction that belongs to one station (CLAUDE.md rule 6).
 * The row-level security policies read app.station_id, so inside this
 * transaction a query only sees and changes that station's rows.
 *
 * The setting lasts until the transaction ends, commit or rollback, so it
 * never carries over to the next user of the pooled connection.
 */
export async function withStation<T>(
  db: Database,
  stationId: string,
  work: (tx: StationTransaction) => Promise<T>,
): Promise<T> {
  if (!UUID.test(stationId)) {
    throw new Error("withStation needs a station id (a UUID)");
  }
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.station_id', ${stationId}, true)`);
    return work(tx);
  });
}
