import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { oneOf, sameStation, stationColumns, stationRules } from "./station-scoped";
import { zones } from "./zones";

export const CUSTOMER_TYPES = ["household", "office", "reseller"] as const;

// A station's customers (spec §6, §13). Collect only what a delivery needs.
export const customers = pgTable(
  "customers",
  {
    ...stationColumns(),
    name: text().notNull(),
    // Normalised mobile number. Unique within a station.
    phone: text().notNull(),
    address: text().notNull(),
    // Street addresses alone are often not enough (CLAUDE.md "Interface").
    landmark: text().notNull(),
    // Optional map pin. Coordinates, not money, so floating point is fine.
    lat: doublePrecision(),
    lng: doublePrecision(),
    zoneId: uuid(),
    type: text({ enum: CUSTOMER_TYPES }).notNull().default("household"),
    creditLimitCentavos: integer().notNull().default(0),
    // How many lent or deposit containers the customer may hold. Empty
    // until the owner sets one (used by container recovery, 2.3).
    containerAllowance: integer(),
    // Hash of the private link token (§13). The token itself is never stored.
    linkTokenHash: text().unique("customers_link_token_hash_unique"),
    messagingOptOut: boolean().notNull().default(false),
  },
  (t) => [
    ...stationRules("customers", t),
    unique("customers_station_id_phone_unique").on(t.stationId, t.phone),
    sameStation("customers_zone_id_fk", [t.stationId, t.zoneId], [zones.stationId, zones.id]),
    oneOf("customers_type_valid", t.type, CUSTOMER_TYPES),
    check("customers_credit_limit_not_negative", sql`${t.creditLimitCentavos} >= 0`),
    check("customers_container_allowance_not_negative", sql`${t.containerAllowance} >= 0`),
    check("customers_pin_complete", sql`(${t.lat} is null) = (${t.lng} is null)`),
    check(
      "customers_pin_in_range",
      sql`${t.lat} between -90 and 90 and ${t.lng} between -180 and 180`,
    ),
  ],
);
