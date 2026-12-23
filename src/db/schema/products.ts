import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { sameStation, stationColumns, stationRules } from "./station-scoped";

// Product lines (water, lpg) and order types are defined in
// src/domain/lines/, not here, so adding a line needs no migration.

/** Weights in kg, exact to the gram. Not money, so a JS number is fine. */
const kg = () => numeric({ precision: 7, scale: 3, mode: "number" });

// One row for each container size, and for LPG each size and brand (spec §6).
export const containerTypes = pgTable(
  "container_types",
  {
    ...stationColumns(),
    line: text().notNull(),
    name: text().notNull(),
    sizeLabel: text().notNull(),
    // The trademark owner of an LPG cylinder. Empty for water containers.
    brand: text(),
    tareKg: kg(),
    netKg: kg(),
    depositCentavos: integer().notNull().default(0),
  },
  (t) => [
    ...stationRules("container_types", t),
    unique("container_types_station_id_line_size_brand_unique")
      .on(t.stationId, t.line, t.sizeLabel, t.brand)
      .nullsNotDistinct(),
    check("container_types_deposit_not_negative", sql`${t.depositCentavos} >= 0`),
    check("container_types_weights_positive", sql`${t.tareKg} > 0 and ${t.netKg} > 0`),
  ],
);

export const products = pgTable(
  "products",
  {
    ...stationColumns(),
    line: text().notNull(),
    name: text().notNull(),
    containerTypeId: uuid(),
    active: boolean().notNull().default(true),
  },
  (t) => [
    ...stationRules("products", t),
    unique("products_station_id_name_unique").on(t.stationId, t.name),
    sameStation(
      "products_container_type_id_fk",
      [t.stationId, t.containerTypeId],
      [containerTypes.stationId, containerTypes.id],
    ),
  ],
);

// A price for one product and order type from a moment on. Future prices can
// be scheduled. Orders copy the price, so a change never alters an order
// already placed (CLAUDE.md rule 7).
export const prices = pgTable(
  "prices",
  {
    ...stationColumns(),
    productId: uuid().notNull(),
    orderType: text().notNull(),
    amountCentavos: integer().notNull(),
    effectiveFrom: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [
    ...stationRules("prices", t),
    unique("prices_product_order_type_effective_from_unique").on(
      t.stationId,
      t.productId,
      t.orderType,
      t.effectiveFrom,
    ),
    sameStation("prices_product_id_fk", [t.stationId, t.productId], [products.stationId, products.id]),
    check("prices_amount_not_negative", sql`${t.amountCentavos} >= 0`),
  ],
);
