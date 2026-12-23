import { sql } from "drizzle-orm";
import { pgPolicy, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// The tenant (spec §6). A station sees and changes only its own row: the
// policy matches id against current_station_id(), which withStation() sets.
// Adding a station means running withStation() with the new station's id.
//
// plan and paid_until arrive with subscriptions (2.1), settings with the
// features that use them.
export const stations = pgTable(
  "stations",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    // Public: it is the order page address. Unique across all stations.
    slug: text().notNull().unique(),
    // Product lines the station sells, such as water and lpg. Not a database
    // enum, so adding a line needs no migration (src/domain/lines/).
    lines: text().array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  () => [
    pgPolicy("station_isolation", {
      for: "all",
      using: sql`id = current_station_id()`,
      withCheck: sql`id = current_station_id()`,
    }),
  ],
);
