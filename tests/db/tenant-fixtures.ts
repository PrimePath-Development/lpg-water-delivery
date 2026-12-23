import { randomInt, randomUUID } from "node:crypto";
import type { Database } from "@/db/client";
import {
  accountEntries,
  auditLog,
  automationRuns,
  automationSettings,
  cashRemittances,
  complianceDocuments,
  containerMovements,
  containerTypes,
  customers,
  depositEntries,
  lpgChecks,
  orderItems,
  orders,
  outbox,
  prices,
  products,
  routes,
  stops,
  vehicles,
  zones,
} from "@/db/schema";

// One way to add a valid row to each station-owned table, for the isolation
// check in isolation.ts and the append-only test. Every table with a
// station_id column needs an entry here: the structure test fails without one.

/**
 * Adds one row that belongs to `stationId` and returns its id. It runs with
 * app.station_id already set to that station. A fixture adds the rows it
 * depends on, such as a customer for an order, through the other fixtures.
 */
export type Fixture = (db: Database, stationId: string) => Promise<string>;

const DAY = "2026-01-05";
const unique = (label: string) => `${label} ${randomUUID()}`;

async function idOf(rows: Promise<{ id: string }[]>): Promise<string> {
  const row = (await rows)[0];
  if (!row) throw new Error("The insert returned no row");
  return row.id;
}

const zone: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(zones)
      .values({ stationId, name: unique("Zone"), deliveryDays: [1, 4] })
      .returning({ id: zones.id }),
  );

const customer: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(customers)
      .values({
        stationId,
        name: "Test customer",
        phone: `+639${randomInt(100_000_000, 999_999_999)}`,
        address: "Test street",
        landmark: "Near the test chapel",
      })
      .returning({ id: customers.id }),
  );

const containerType: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(containerTypes)
      .values({
        stationId,
        line: "lpg",
        name: unique("11 kg"),
        sizeLabel: unique("11 kg"),
        brand: "Test brand",
        tareKg: 13.5,
        netKg: 11,
        depositCentavos: 150_000,
      })
      .returning({ id: containerTypes.id }),
  );

const product: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(products)
      .values({ stationId, line: "water", name: unique("Product") })
      .returning({ id: products.id }),
  );

const price: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(prices)
      .values({
        stationId,
        productId: await product(db, stationId),
        orderType: "exchange",
        amountCentavos: 3_500,
        effectiveFrom: new Date(),
      })
      .returning({ id: prices.id }),
  );

const order: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(orders)
      .values({
        stationId,
        customerId: await customer(db, stationId),
        source: "staff",
        paymentMethod: "cash",
        deliveryDate: DAY,
        idempotencyKey: randomUUID(),
        totalCentavos: 3_500,
      })
      .returning({ id: orders.id }),
  );

const orderItem: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(orderItems)
      .values({
        stationId,
        orderId: await order(db, stationId),
        productId: await product(db, stationId),
        orderType: "exchange",
        qtyOrdered: 1,
        unitPriceCentavos: 3_500,
      })
      .returning({ id: orderItems.id }),
  );

const vehicle: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(vehicles)
      .values({ stationId, name: unique("Vehicle"), maxLoadKg: 500 })
      .returning({ id: vehicles.id }),
  );

const complianceDocument: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(complianceDocuments)
      .values({ stationId, kind: "doe_license", number: "TEST-1", expiresOn: "2027-01-01" })
      .returning({ id: complianceDocuments.id }),
  );

const route: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(routes)
      .values({ stationId, deliveryDate: DAY, driverId: randomUUID() })
      .returning({ id: routes.id }),
  );

const stop: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(stops)
      .values({
        stationId,
        routeId: await route(db, stationId),
        orderId: await order(db, stationId),
        kind: "delivery",
        position: 0,
      })
      .returning({ id: stops.id }),
  );

const lpgCheck: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(lpgChecks)
      .values({
        stationId,
        stopId: await stop(db, stationId),
        containerTypeId: await containerType(db, stationId),
        sealOk: true,
        noVisibleDamage: true,
        tareKg: 13.5,
        expectedGrossKg: 24.5,
        actualGrossKg: 24.5,
        leakTestOk: true,
        result: "passed",
      })
      .returning({ id: lpgChecks.id }),
  );

const cashRemittance: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(cashRemittances)
      .values({
        stationId,
        driverId: randomUUID(),
        deliveryDate: DAY,
        expectedCentavos: 100_000,
        actualCentavos: 100_000,
      })
      .returning({ id: cashRemittances.id }),
  );

const containerMovement: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(containerMovements)
      .values({
        stationId,
        containerTypeId: await containerType(db, stationId),
        qty: 1,
        fromKind: "station",
        toKind: "customer",
        toId: await customer(db, stationId),
        state: "full",
        terms: "lent",
      })
      .returning({ id: containerMovements.id }),
  );

const accountEntry: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(accountEntries)
      .values({
        stationId,
        customerId: await customer(db, stationId),
        kind: "charge",
        amountCentavos: 3_500,
      })
      .returning({ id: accountEntries.id }),
  );

const depositEntry: Fixture = async (db, stationId) =>
  idOf(
    db
      .insert(depositEntries)
      .values({
        stationId,
        customerId: await customer(db, stationId),
        containerTypeId: await containerType(db, stationId),
        kind: "received",
        amountCentavos: 150_000,
      })
      .returning({ id: depositEntries.id }),
  );

const automationSetting: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(automationSettings)
      .values({ stationId, key: unique("test_automation"), enabled: true })
      .returning({ id: automationSettings.id }),
  );

const automationRun: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(automationRuns)
      .values({
        stationId,
        key: "test_automation",
        idempotencyKey: randomUUID(),
        status: "succeeded",
      })
      .returning({ id: automationRuns.id }),
  );

const outboxEvent: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(outbox)
      .values({ stationId, event: "test.event", payload: { test: true } })
      .returning({ id: outbox.id }),
  );

const auditEntry: Fixture = (db, stationId) =>
  idOf(
    db
      .insert(auditLog)
      .values({ stationId, action: "test", entity: "test" })
      .returning({ id: auditLog.id }),
  );

export const fixtures: Record<string, Fixture> = {
  zones: zone,
  customers: customer,
  container_types: containerType,
  products: product,
  prices: price,
  orders: order,
  order_items: orderItem,
  vehicles: vehicle,
  compliance_documents: complianceDocument,
  routes: route,
  stops: stop,
  lpg_checks: lpgCheck,
  cash_remittances: cashRemittance,
  container_movements: containerMovement,
  account_entries: accountEntry,
  deposit_entries: depositEntry,
  automation_settings: automationSetting,
  automation_runs: automationRun,
  outbox: outboxEvent,
  audit_log: auditEntry,
};
