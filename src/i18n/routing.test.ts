import { describe, expect, it } from "vitest";
import { defaultLocale, resolveLocale } from "./locales";
import { routeLocale, safeReturnPath } from "./routing";

describe("resolveLocale", () => {
  it("uses Filipino when no language has been chosen", () => {
    expect(defaultLocale).toBe("fil");
    expect(resolveLocale(undefined)).toBe("fil");
  });

  it("uses the saved language", () => {
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("fil")).toBe("fil");
  });

  it("ignores a cookie value that is not a supported language", () => {
    expect(resolveLocale("de")).toBe("fil");
    expect(resolveLocale("")).toBe("fil");
  });
});

describe("routeLocale", () => {
  it("serves a clean URL from the saved language without changing the URL", () => {
    expect(routeLocale("/driver", "en")).toEqual({ action: "rewrite", pathname: "/en/driver" });
    expect(routeLocale("/aqua-ni-juan", undefined)).toEqual({
      action: "rewrite",
      pathname: "/fil/aqua-ni-juan",
    });
  });

  it("serves the home page from the language root", () => {
    expect(routeLocale("/", undefined)).toEqual({ action: "rewrite", pathname: "/fil" });
  });

  it("saves a language typed in the URL and redirects to the clean URL", () => {
    expect(routeLocale("/en/dashboard", "fil")).toEqual({
      action: "redirect",
      pathname: "/dashboard",
      locale: "en",
    });
    expect(routeLocale("/fil", "en")).toEqual({ action: "redirect", pathname: "/", locale: "fil" });
    expect(routeLocale("/en/", undefined)).toEqual({
      action: "redirect",
      pathname: "/",
      locale: "en",
    });
  });

  it("treats a path that only starts like a language as a normal path", () => {
    expect(routeLocale("/english-water", undefined)).toEqual({
      action: "rewrite",
      pathname: "/fil/english-water",
    });
  });

  it("leaves API routes alone, but not slugs that start with api", () => {
    expect(routeLocale("/api", "en")).toEqual({ action: "none" });
    expect(routeLocale("/api/driver/sync", "en")).toEqual({ action: "none" });
    expect(routeLocale("/apiary", "en")).toEqual({ action: "rewrite", pathname: "/en/apiary" });
  });
});

describe("safeReturnPath", () => {
  it("keeps a path on this site, with its query", () => {
    expect(safeReturnPath("/driver")).toBe("/driver");
    expect(safeReturnPath("/aqua-ni-juan?ref=qr")).toBe("/aqua-ni-juan?ref=qr");
  });

  it.each([
    "https://evil.example/",
    "//evil.example/",
    "/\\evil.example/",
    "/\t/evil.example/",
    "javascript:alert(1)",
    "driver",
    "",
  ])("sends %j to the home page instead", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });

  it("sends a missing value to the home page", () => {
    expect(safeReturnPath(null)).toBe("/");
  });
});
