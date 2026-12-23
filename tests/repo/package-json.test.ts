import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Rules from CLAUDE.md: scripts must run on the Windows laptop and on the
// Linux server, and every dependency is pinned to an exact version.

type PackageJson = {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const packageJson = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../package.json", import.meta.url)), "utf8"),
) as PackageJson;

// pnpm runs scripts with cmd.exe on Windows and sh on Linux.
const shellOnlySyntax: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /(^|&&|\|\|)\s*(rm|cp|mv|mkdir|touch|cat|export|source|chmod)\s/,
    "a Unix-only command (write a Node or tsx script instead)",
  ],
  [
    /(^|&&|\|\|)\s*[A-Za-z_][A-Za-z0-9_]*=/,
    "an inline VAR=value assignment (load it inside the script instead)",
  ],
  [/\$[A-Za-z_{(]/, "a shell variable or command substitution"],
  [/'/, "single quotes, which cmd.exe does not treat as quotes"],
  [/;/, "a ';' separator, which cmd.exe does not support (use &&)"],
  [/\\/, "a backslash, which breaks paths on Linux"],
];

function findShellProblems(command: string): string[] {
  return shellOnlySyntax
    .filter(([pattern]) => pattern.test(command))
    .map(([, problem]) => problem);
}

const EXACT_VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

describe("findShellProblems", () => {
  it.each([
    "rm -rf .next",
    "next build && rm -rf out",
    "NODE_ENV=test vitest run",
    "export FOO=1 && next dev",
    "eslint 'src/**/*.ts'",
    "next dev; vitest",
    "echo $HOME",
    "node scripts\\seed.ts",
  ])("flags %s", (command) => {
    expect(findShellProblems(command)).not.toEqual([]);
  });

  it.each(["next typegen && tsc --noEmit", "eslint --max-warnings 0", "tsx src/db/migrate.ts"])(
    "accepts %s",
    (command) => {
      expect(findShellProblems(command)).toEqual([]);
    },
  );
});

describe("package.json", () => {
  it.each(Object.entries(packageJson.scripts ?? {}))(
    "script %s works in both cmd.exe and sh",
    (_name, command) => {
      expect(findShellProblems(command)).toEqual([]);
    },
  );

  const dependencies = Object.entries({
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  });

  it.each(dependencies)("pins %s to an exact version", (_name, version) => {
    expect(version).toMatch(EXACT_VERSION);
  });
});
