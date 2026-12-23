import { sql } from "drizzle-orm";
import { check, date, integer, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { containerTypes, products } from "./products";
import { oneOf, sameStation, stationColumns, stationRules } from "./station-scoped";

// Spec §5.4. A partial delivery still counts as delivered.
export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "assigned",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "failed",
] as const;
export const ORDER_SOURCES = ["web", "staff", "subscription", "messenger"] as const;
// Phase 1 payments (§11). QR Ph arrives in 3.6.
export const PAYMENT_METHODS = ["cash", "transfer"] as const;

export const orders = pgTable(
  "orders",
  {
    ...stationColumns(),
    customerId: uuid().notNull(),
    status: text({ enum: ORDER_STATUSES }).notNull().default("pending"),
    source: text({ enum: ORDER_SOURCES }).notNull(),
    paymentMethod: text({ enum: PAYMENT_METHODS }).notNull(),
    // The delivery day in Manila time (CLAUDE.md rule 8).
    deliveryDate: date().notNull(),
    // Submitting the same order twice creates one order.
    idempotencyKey: text().notNull(),
    // The sum of the items at the prices copied when the order was placed.
    totalCentavos: integer().notNull(),
  },
  (t) => [
    ...stationRules("orders", t),
    unique("orders_station_id_idempotency_key_unique").on(t.stationId, t.idempotencyKey),
    sameStation(
      "orders_customer_id_fk",
      [t.stationId, t.customerId],
      [customers.stationId, customers.id],
    ),
    oneOf("orders_status_valid", t.status, ORDER_STATUSES),
    oneOf("orders_source_valid", t.source, ORDER_SOURCES),
    oneOf("orders_payment_method_valid", t.paymentMethod, PAYMENT_METHODS),
    check("orders_total_not_negative", sql`${t.totalCentavos} >= 0`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    ...stationColumns(),
    orderId: uuid().notNull(),
    productId: uuid().notNull(),
    orderType: text().notNull(),
    qtyOrdered: integer().notNull(),
    // Empty until the stop is completed. A partial delivery is charged for
    // what was delivered.
    qtyDelivered: integer(),
    // Copied from the price when the order was placed (CLAUDE.md rule 7).
    unitPriceCentavos: integer().notNull(),
    emptiesExpected: integer().notNull().default(0),
    // For LPG, the size and brand of the empty the customer will hand in.
    emptyContainerTypeId: uuid(),
  },
  (t) => [
    ...stationRules("order_items", t),
    sameStation("order_items_order_id_fk", [t.stationId, t.orderId], [orders.stationId, orders.id]),
    sameStation(
      "order_items_product_id_fk",
      [t.stationId, t.productId],
      [products.stationId, products.id],
    ),
    sameStation(
      "order_items_empty_container_type_id_fk",
      [t.stationId, t.emptyContainerTypeId],
      [containerTypes.stationId, containerTypes.id],
    ),
    check("order_items_qty_ordered_positive", sql`${t.qtyOrdered} > 0`),
    check("order_items_qty_delivered_not_negative", sql`${t.qtyDelivered} >= 0`),
    check("order_items_unit_price_not_negative", sql`${t.unitPriceCentavos} >= 0`),
    check("order_items_empties_expected_not_negative", sql`${t.emptiesExpected} >= 0`),
  ],
);
