import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { locales } from "./locales";

// CLAUDE.md: all text goes through the English and Filipino translation files.
// Both files must have the same keys and the same {placeholders}.

type Messages = { [key: string]: string | Messages };

const messagesDir = fileURLToPath(new URL("./messages/", import.meta.url));

function loadMessages(locale: string): Messages {
  return JSON.parse(readFileSync(`${messagesDir}${locale}.json`, "utf8")) as Messages;
}

function flatten(messages: Messages, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      result.set(path, value);
    } else {
      for (const [nested, text] of flatten(value, path)) result.set(nested, text);
    }
  }
  return result;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\s*([A-Za-z0-9_]+)/g)].map((match) => match[1] ?? "").sort();
}

const flat = new Map(locales.map((locale) => [locale, flatten(loadMessages(locale))]));
const [reference, ...others] = locales;
const referenceMessages = flat.get(reference)!;

describe("translation files", () => {
  it("has one file per supported language and no others", () => {
    const files = readdirSync(messagesDir)
      .filter((file) => file.endsWith(".json"))
      .map((file) => file.replace(/\.json$/, ""))
      .sort();
    expect(files).toEqual([...locales].sort());
  });

  it.each(others)(`%s has exactly the same keys as ${reference}`, (locale) => {
    const keys = [...flat.get(locale)!.keys()].sort();
    expect(keys).toEqual([...referenceMessages.keys()].sort());
  });

  it.each(locales)("%s has no empty messages", (locale) => {
    const empty = [...flat.get(locale)!].filter(([, text]) => text.trim() === "").map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it.each(others)(`%s uses the same placeholders as ${reference}`, (locale) => {
    const mismatched = [...referenceMessages]
      .filter(([key, text]) => {
        const other = flat.get(locale)!.get(key);
        return other !== undefined && placeholders(other).join() !== placeholders(text).join();
      })
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });
});
