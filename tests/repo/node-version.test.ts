import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// CI installs the Node version in .node-version, so it must be exact and
// match the Node type definitions the code is checked against.

const nodeVersionPath = fileURLToPath(new URL("../../.node-version", import.meta.url));
const packageJson = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../package.json", import.meta.url)), "utf8"),
) as { devDependencies?: Record<string, string> };

function major(version: string): number {
  return Number(version.replace(/^v/, "").split(".")[0]);
}

describe(".node-version", () => {
  it("exists", () => {
    expect(existsSync(nodeVersionPath)).toBe(true);
  });

  it("pins an exact Node version", () => {
    const version = readFileSync(nodeVersionPath, "utf8").trim();
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("matches the major version of @types/node", () => {
    const version = readFileSync(nodeVersionPath, "utf8").trim();
    const types = packageJson.devDependencies?.["@types/node"] ?? "";
    expect(major(types)).toBe(major(version));
  });
});
