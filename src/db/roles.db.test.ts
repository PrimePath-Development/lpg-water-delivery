import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";

// CLAUDE.md rule 6: the app connects as a role that does not own the tables.
// These tests run against the test database, reset and migrated by
// tests/db/global-setup.ts.

const { appUrl, ownerUrl } = inject("testDatabase");

let owner: Client;
let app: Client;
const probe = `probe_${randomUUID().replaceAll("-", "")}`;

beforeAll(async () => {
  owner = new Client({ connectionString: ownerUrl });
  app = new Client({ connectionString: appUrl });
  await owner.connect();
  await app.connect();
  // A table made by the owner, as every migration will.
  await owner.query(`create table ${probe} (id int primary key, note text)`);
});

afterAll(async () => {
  await owner.query(`drop table if exists ${probe}`);
  await owner.end();
  await app.end();
});

describe("the app role", () => {
  it("has no special powers", async () => {
    const { rows } = await app.query<{
      rolsuper: boolean;
      rolcreatedb: boolean;
      rolcreaterole: boolean;
      rolbypassrls: boolean;
      rolreplication: boolean;
    }>(
      `select rolsuper, rolcreatedb, rolcreaterole, rolbypassrls, rolreplication
         from pg_roles where rolname = current_user`,
    );
    expect(rows[0]).toEqual({
      rolsuper: false,
      rolcreatedb: false,
      rolcreaterole: false,
      rolbypassrls: false,
      rolreplication: false,
    });
  });

  it("owns no tables", async () => {
    const { rows } = await app.query<{ count: string }>(
      `select count(*) from pg_tables where tableowner = current_user`,
    );
    expect(rows[0]?.count).toBe("0");
  });

  it("cannot create a table", async () => {
    await expect(app.query(`create table app_made (id int)`)).rejects.toThrow(/permission denied/);
  });

  it("cannot change or drop a table the owner made", async () => {
    await expect(app.query(`alter table ${probe} add column extra int`)).rejects.toThrow(
      /must be owner/,
    );
    await expect(app.query(`drop table ${probe}`)).rejects.toThrow(/must be owner/);
  });

  it("can read and write rows in a table the owner made", async () => {
    await app.query(`insert into ${probe} (id, note) values (1, 'a')`);
    await app.query(`update ${probe} set note = 'b' where id = 1`);
    const { rows } = await app.query(`select note from ${probe} where id = 1`);
    expect(rows).toEqual([{ note: "b" }]);
    await app.query(`delete from ${probe} where id = 1`);
  });
});

describe("migrations", () => {
  it("ran on the empty test database", async () => {
    const { rows } = await owner.query<{ count: string }>(
      `select count(*) from drizzle.__drizzle_migrations`,
    );
    expect(Number(rows[0]?.count)).toBeGreaterThan(0);
  });
});
