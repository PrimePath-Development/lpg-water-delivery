import { describe, expect, it } from "vitest";
import { databaseEnv, EnvError, migrationEnv, readEnv } from "./env";

describe("readEnv", () => {
  it("returns the checked values", () => {
    const env = readEnv(databaseEnv, {
      DATABASE_URL: "postgres://delivery_app:secret@localhost:5432/delivery",
    });
    expect(env.DATABASE_URL).toBe("postgres://delivery_app:secret@localhost:5432/delivery");
  });

  it("names a missing variable", () => {
    expect(() => readEnv(migrationEnv, {})).toThrow(EnvError);
    expect(() => readEnv(migrationEnv, {})).toThrow(/DATABASE_MIGRATION_URL/);
  });

  it("rejects a URL that is not a Postgres URL", () => {
    expect(() => readEnv(databaseEnv, { DATABASE_URL: "mysql://u:p@localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("never puts the value in the error, because it may hold a password", () => {
    const secret = "postgres://delivery_app:hunter2-very-secret@localhost:5432/";
    try {
      readEnv(databaseEnv, { DATABASE_URL: secret.replace("postgres://", "nope://") });
      expect.unreachable();
    } catch (error) {
      expect(String((error as Error).message)).not.toContain("hunter2");
      expect(JSON.stringify(error)).not.toContain("hunter2");
    }
  });
});
