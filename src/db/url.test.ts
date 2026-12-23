import { describe, expect, it } from "vitest";
import { databaseName, loginOf, testDatabaseUrl, withDatabaseName } from "./url";

describe("database URLs", () => {
  it("reads the database name", () => {
    expect(databaseName("postgres://delivery_app:pw@localhost:5432/delivery")).toBe("delivery");
  });

  it("points a URL at another database, keeping the login", () => {
    expect(withDatabaseName("postgres://delivery_app:p%40ss@localhost:5432/delivery", "delivery_test")).toBe(
      "postgres://delivery_app:p%40ss@localhost:5432/delivery_test",
    );
  });

  it("names the test database after the real one", () => {
    expect(testDatabaseUrl("postgres://u:p@localhost:5432/delivery")).toBe(
      "postgres://u:p@localhost:5432/delivery_test",
    );
  });

  it("reads the login, decoding special characters", () => {
    expect(loginOf("postgres://delivery_app:p%40ss%2Fw@localhost/delivery")).toEqual({
      user: "delivery_app",
      password: "p@ss/w",
    });
  });

  it("keeps query options such as sslmode", () => {
    expect(withDatabaseName("postgres://u:p@db.internal/delivery?sslmode=require", "x")).toBe(
      "postgres://u:p@db.internal/x?sslmode=require",
    );
  });
});
