import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, inject, it } from "vitest";
import { createDb, type Database } from "./client";
import { withStation } from "./with-station";

// CLAUDE.md rule 6: queries run in a transaction that sets app.station_id.
// The RLS policies in 0.5 read this setting, so it must never leak from one
// station's transaction into another's.

const { appUrl } = inject("testDatabase");

// One connection, so a leak into the next use of the connection would show.
const single = createDb(appUrl, { max: 1 });
const pooled = createDb(appUrl, { max: 4 });

afterAll(async () => {
  await single.close();
  await pooled.close();
});

async function currentStation(db: Pick<Database, "execute">): Promise<string | null> {
  const result = await db.execute<{ station: string | null }>(
    sql`select nullif(current_setting('app.station_id', true), '') as station`,
  );
  return result.rows[0]?.station ?? null;
}

describe("withStation", () => {
  it("sets app.station_id inside the transaction", async () => {
    const stationId = randomUUID();
    const seen = await withStation(single.db, stationId, (tx) => currentStation(tx));
    expect(seen).toBe(stationId);
  });

  it("clears it when the transaction ends", async () => {
    await withStation(single.db, randomUUID(), async () => undefined);
    expect(await currentStation(single.db)).toBeNull();
  });

  it("clears it when the transaction fails, and rolls the work back", async () => {
    const failure = new Error("stop");
    await expect(
      withStation(single.db, randomUUID(), async (tx) => {
        await tx.execute(sql`select 1`);
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(await currentStation(single.db)).toBeNull();
  });

  it("keeps two stations apart when they run at the same time", async () => {
    const stationA = randomUUID();
    const stationB = randomUUID();
    const look = (stationId: string) =>
      withStation(pooled.db, stationId, async (tx) => {
        await tx.execute(sql`select pg_sleep(0.05)`);
        return currentStation(tx);
      });

    const [seenA, seenB] = await Promise.all([look(stationA), look(stationB)]);
    expect(seenA).toBe(stationA);
    expect(seenB).toBe(stationB);
  });

  it.each(["", "not-a-uuid", "1; drop table stations", "00000000-0000-0000-0000-00000000000g"])(
    "refuses %j as a station id before touching the database",
    async (stationId) => {
      let ran = false;
      await expect(
        withStation(single.db, stationId, async () => {
          ran = true;
        }),
      ).rejects.toThrow(/station id/);
      expect(ran).toBe(false);
    },
  );
});
