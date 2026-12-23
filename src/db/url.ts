// Helpers for postgres:// connection URLs. They never log or return a password
// on their own; loginOf is only used by `pnpm db:setup` to set role passwords.

export function databaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}

export function withDatabaseName(url: string, name: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${encodeURIComponent(name)}`;
  return parsed.toString();
}

/** Tests run on a separate database with the same logins: delivery becomes delivery_test. */
export function testDatabaseUrl(url: string): string {
  return withDatabaseName(url, `${databaseName(url)}_test`);
}

export function loginOf(url: string): { user: string; password: string } {
  const parsed = new URL(url);
  return {
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
  };
}
