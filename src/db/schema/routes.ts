import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { orders } from "./orders";
import { containerTypes } from "./products";
import { vehicles } from "./station-setup";
import { oneOf, sameStation, stationColumns, stationRules } from "./station-scoped";

export const ROUTE_STATUSES = ["planned", "in_progress", "finished"] as const;

// One route per driver per day (spec §6, §8).
export const routes = pgTable(
  "routes",
  {
    ...stationColumns(),
    // The delivery day in Manila time (CLAUDE.md rule 8).
    deliveryDate: date().notNull(),
    // The foreign key to users arrives with logins in 0.8.
    driverId: uuid().notNull(),
    vehicleId: uuid(),
    status: text({ enum: ROUTE_STATUSES }).notNull().default("planned"),
  },
  (t) => [
    ...stationRules("routes", t),
    unique("routes_station_id_delivery_date_driver_id_unique").on(
      t.stationId,
      t.deliveryDate,
      t.driverId,
    ),
    sameStation("routes_vehicle_id_fk", [t.stationId, t.vehicleId], [vehicles.stationId, vehicles.id]),
    oneOf("routes_status_valid", t.status, ROUTE_STATUSES),
  ],
);

export const STOP_KINDS = ["delivery", "pickup"] as const;
export const STOP_STATUSES = ["pending", "completed", "failed"] as const;
// Spec §5.3.
export const FAIL_REASONS = ["nobody_home", "refused", "no_money", "wrong_address", "other"] as const;

// One order can have several stops if an attempt fails. A failed stop is
// rescheduled as a new stop, never reopened.
export const stops = pgTable(
  "stops",
  {
    ...stationColumns(),
    routeId: uuid().notNull(),
    // Empty for a pickup that is not part of an order.
    orderId: uuid(),
    kind: text({ enum: STOP_KINDS }).notNull(),
    position: integer().notNull(),
    status: text({ enum: STOP_STATUSES }).notNull().default("pending"),
    failReason: text({ enum: FAIL_REASONS }),
    completedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    ...stationRules("stops", t),
    sameStation("stops_route_id_fk", [t.stationId, t.routeId], [routes.stationId, routes.id]),
    sameStation("stops_order_id_fk", [t.stationId, t.orderId], [orders.stationId, orders.id]),
    oneOf("stops_kind_valid", t.kind, STOP_KINDS),
    oneOf("stops_status_valid", t.status, STOP_STATUSES),
    oneOf("stops_fail_reason_valid", t.failReason, FAIL_REASONS),
    check("stops_position_not_negative", sql`${t.position} >= 0`),
    check("stops_delivery_has_order", sql`${t.kind} <> 'delivery' or ${t.orderId} is not null`),
    check("stops_fail_reason_when_failed", sql`(${t.status} = 'failed') = (${t.failReason} is not null)`),
    check("stops_completed_at_when_done", sql`(${t.status} = 'pending') = (${t.completedAt} is null)`),
  ],
);

export const LPG_CHECK_RESULTS = ["passed", "rejected"] as const;

const kg = () => numeric({ precision: 7, scale: 3, mode: "number" });

// The door checks for one LPG cylinder (spec §12.1). Rejected rows form the
// do-not-sell list. A passed row needs every check recorded and passed, so a
// cylinder cannot be marked safe with a check skipped.
export const lpgChecks = pgTable(
  "lpg_checks",
  {
    ...stationColumns(),
    stopId: uuid().notNull(),
    containerTypeId: uuid().notNull(),
    sealOk: boolean().notNull(),
    noVisibleDamage: boolean().notNull(),
    tareKg: kg(),
    expectedGrossKg: kg(),
    actualGrossKg: kg(),
    // Done after connecting. Empty when the cylinder was rejected before that.
    leakTestOk: boolean(),
    result: text({ enum: LPG_CHECK_RESULTS }).notNull(),
    rejectReason: text(),
    // Storage key of the optional photo, uploaded after the text data.
    photoKey: text(),
  },
  (t) => [
    ...stationRules("lpg_checks", t),
    sameStation("lpg_checks_stop_id_fk", [t.stationId, t.stopId], [stops.stationId, stops.id]),
    sameStation(
      "lpg_checks_container_type_id_fk",
      [t.stationId, t.containerTypeId],
      [containerTypes.stationId, containerTypes.id],
    ),
    oneOf("lpg_checks_result_valid", t.result, LPG_CHECK_RESULTS),
    check(
      "lpg_checks_passed_means_all_checks_passed",
      sql`${t.result} <> 'passed' or (${t.sealOk} and ${t.noVisibleDamage} and ${t.leakTestOk} is true
        and ${t.tareKg} is not null and ${t.expectedGrossKg} is not null and ${t.actualGrossKg} is not null)`,
    ),
    check(
      "lpg_checks_rejected_has_reason",
      sql`(${t.result} = 'rejected') = (${t.rejectReason} is not null)`,
    ),
    check(
      "lpg_checks_weights_positive",
      sql`${t.tareKg} > 0 and ${t.expectedGrossKg} > 0 and ${t.actualGrossKg} > 0`,
    ),
  ],
);

// Cash a driver turns in at the end of the day, against what was expected
// (spec §5.3, A3).
export const cashRemittances = pgTable(
  "cash_remittances",
  {
    ...stationColumns(),
    // The foreign key to users arrives with logins in 0.8.
    driverId: uuid().notNull(),
    deliveryDate: date().notNull(),
    expectedCentavos: integer().notNull(),
    actualCentavos: integer().notNull(),
    note: text(),
  },
  (t) => [
    ...stationRules("cash_remittances", t),
    unique("cash_remittances_station_id_driver_id_delivery_date_unique").on(
      t.stationId,
      t.driverId,
      t.deliveryDate,
    ),
    check("cash_remittances_expected_not_negative", sql`${t.expectedCentavos} >= 0`),
    check("cash_remittances_actual_not_negative", sql`${t.actualCentavos} >= 0`),
  ],
);
