import type { Client } from "pg";
import { afterAll, beforeAll, expect, inject, it } from "vitest";
import { connect } from "../../tests/db/sql";

// CLAUDE.md rules 1 and 8, checked on every column of every table, so a new
// table cannot quietly break them.

const { ownerUrl } = inject("testDatabase");

interface Column {
  table: string;
  column: string;
  type: string;
}

let owner: Client;
let columns: Column[];

beforeAll(async () => {
  owner = await connect(ownerUrl);
  const { rows } = await owner.query<Column>(
    `select table_name as "table", column_name as "column", data_type as type
     from information_schema.columns
     where table_schema = 'public'
     order by table_name, ordinal_position`,
  );
  columns = rows;
});

afterAll(async () => {
  await owner?.end();
});

const name = (c: Column) => `${c.table}.${c.column} (${c.type})`;
const MONEY_WORDS = /price|amount|total|balance|fee|cost|deposit|credit|cash|peso|centavo/;

it("finds the tables to check", () => {
  expect(columns.length).toBeGreaterThan(0);
});

it("keeps money in integer centavos (rule 1)", () => {
  const wrong = columns.filter(
    (c) =>
      (c.column.endsWith("_centavos") && !["integer", "bigint"].includes(c.type)) ||
      (["real", "double precision", "numeric", "money"].includes(c.type) &&
        MONEY_WORDS.test(c.column)),
  );
  expect(wrong.map(name)).toEqual([]);
});

it("stores points in time as timestamptz, in UTC (rule 8)", () => {
  const wrong = columns.filter(
    (c) =>
      c.type === "timestamp without time zone" ||
      (c.column.endsWith("_at") && c.type !== "timestamp with time zone"),
  );
  expect(wrong.map(name)).toEqual([]);
});

it("stores delivery days and other calendar days as date (rule 8)", () => {
  const wrong = columns.filter(
    (c) =>
      (c.column === "date" || c.column.endsWith("_date") || c.column.endsWith("_on")) &&
      c.type !== "date",
  );
  expect(wrong.map(name)).toEqual([]);
});
