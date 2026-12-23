import { sql } from "drizzle-orm";
import { check, pgTable, smallint, text, unique } from "drizzle-orm/pg-core";
import { stationColumns, stationRules } from "./station-scoped";

// Delivery areas, used to group stops into routes (spec §6, §8).
export const zones = pgTable(
  "zones",
  {
    ...stationColumns(),
    name: text().notNull(),
    // The weekdays this zone gets deliveries, as ISO numbers: 1 is Monday
    // and 7 is Sunday.
    deliveryDays: smallint().array().notNull().default(sql`'{}'::smallint[]`),
  },
  (t) => [
    ...stationRules("zones", t),
    unique("zones_station_id_name_unique").on(t.stationId, t.name),
    check("zones_delivery_days_are_weekdays", sql`${t.deliveryDays} <@ '{1,2,3,4,5,6,7}'::smallint[]`),
  ],
);
