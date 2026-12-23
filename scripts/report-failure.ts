// Prints an error and what caused it, then marks the script as failed.
// Drizzle wraps database errors ("Failed query: ..."), and the real reason,
// such as a failed login, is in the cause. Postgres errors never contain
// passwords, so the chain is safe to print.
export function reportFailure(error: unknown): void {
  const messages: string[] = [];
  for (let current: unknown = error; current instanceof Error; current = current.cause) {
    messages.push(current.message);
  }
  console.error(messages.length ? messages.join("\n  caused by: ") : String(error));
  process.exitCode = 1;
}
