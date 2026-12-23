# CLAUDE.md

Order, delivery and container-tracking software for Philippine water refilling stations and LPG dealers. Station owners pay a monthly subscription. Their customers order for free and never install an app.

The full spec is in `INSTRUCTIONS.md`. Read the section you need before starting a task. Do not load the whole file for small changes.

## Current phase

Phase 0 (setup). Update this line when a phase is finished. Do not build features from a later phase unless asked.

## Stack

- Next.js (App Router) and TypeScript in strict mode. One app serves the order page, owner dashboard and driver app.
- PostgreSQL with Drizzle ORM. Row-level security separates stations.
- pg-boss for scheduled and background jobs. It uses Postgres, so there is no Redis.
- Driver app: an installable web app (PWA) that works offline, using Serwist and Dexie.
- Better Auth for owner, staff and driver logins. Customers have no login.
- Vitest for unit and database tests, Playwright for the main user flows.
- Production runs on Linux with Docker Compose on AWS. Local development runs directly on Windows. n8n runs separately and is optional at runtime.

Use the current stable version of each package and pin it. Ask before adding a dependency that overlaps with one above.

## Commands

Phase 0 creates these scripts. Keep the names.

```bash
pnpm dev            # web app
pnpm worker         # background jobs
pnpm db:generate    # create a migration from schema changes
pnpm db:migrate
pnpm db:seed        # demo station that sells both water and LPG
pnpm test           # add a path to run one file
pnpm test:e2e
pnpm check          # typecheck and lint
```

## Layout

```
src/app/[locale]/                    root layout; the language never shows in URLs
src/app/[locale]/(order)/[slug]/     public order page, served at /{slug}
src/app/[locale]/(owner)/dashboard/  owner and staff, served at /dashboard
src/app/[locale]/(driver)/driver/    driver PWA, served at /driver
src/app/api/                webhooks and driver sync (no language)
src/proxy.ts                serves each URL from the saved language (cookie, Filipino by default)
src/i18n/                   locales, next-intl config, messages/fil.json and messages/en.json
src/domain/                 orders, containers, accounts, routes (no framework imports)
src/domain/lines/           water.ts, lpg.ts, one shared ProductLine interface
src/jobs/                   pg-boss jobs
src/notify/                 the only place that messages customers
src/db/                     schema, migrations, RLS policies
```

## Rules that protect the data

1. **Money is integer centavos.** Name the fields `*_centavos`. Never use floats.
2. **Ledgers are append-only.** Never update or delete rows in `container_movements`, `account_entries` or `deposit_entries`. Fix a mistake with a reversing entry that has a reason and a user.
3. **Balances are calculated from the ledgers.** If a balance is cached, a test must prove it matches the ledger.
4. **Completing a stop is one transaction.** The stop result, container movements, charge and payment all save, or none do.
5. **Everything from a driver's phone or a webhook is idempotent.** Use the client event ID or provider event ID as a unique key. Sending it twice must change nothing.
6. **Every tenant table has `station_id` and an RLS policy.** Queries run in a transaction that sets `app.station_id`. The app connects as a role that does not own the tables. A new table needs a test showing station A cannot read station B.
7. **Prices are copied onto the order** when it is placed. A later price change never alters an existing order.
8. **Store times in UTC and show them in Asia/Manila.** Delivery days are `date` columns in Manila time.

## Water and LPG

- Differences between product lines live in `src/domain/lines/`. Do not write `if (line === 'lpg')` anywhere else. Adding ice later should mean one new file plus seed data.
- An LPG stop cannot be completed until the seal, weight and leak checks are recorded. No role can skip this.
- "Exchange" means a customer hands in an empty and gets a filled cylinder. "Swapping" is a legal term for trades between LPG companies. Do not use it in the UI.
- A customer holding an LPG cylinder does not own it. The brand does. Deposits must always be refundable in the app.
- A gas leak report skips all automation: show the safety message, alert the owner at once, and never let a bot or AI reply handle it.

## Automation

- Jobs that touch orders, money or containers run in `src/jobs/`, never in n8n.
- n8n handles team alerts, reports, onboarding and AI order drafts. It calls our API and has no database access. The product must keep working when n8n is down.
- Station owners switch prebuilt automations on or off. Never let them build or edit workflows, because n8n's free license does not allow that.
- AI may draft an order. A customer or staff member confirms it before it is saved as a real order.
- Every automation has an off switch per station, a log entry and an idempotency key.
- Message customers only through `src/notify/`. It enforces quiet hours, limits, opt-outs and the Messenger 24-hour rule.
- No links in SMS. Philippine carriers may block them.

## Privacy, money and tax

- Never show a balance, address or order history from a phone number alone. It needs the customer's private link.
- Do not log names, phone numbers, addresses, tokens or message text.
- Customer payments go straight to the station's own account. We never hold their money.
- Do not call anything the app produces an "invoice" or "official receipt". Use "delivery slip".

## Interface

- Driver screens: large buttons, one hand, readable in sunlight, usable on a cheap Android phone with no signal. Filipino by default.
- Order page: usable inside Messenger's built-in browser. A repeat order takes three taps or fewer.
- All text goes through the translation files in English and Filipino. Do not hardcode strings.
- Addresses need a landmark field. Street addresses alone are often not enough.

## How to work

- For anything touching the ledgers, driver sync, RLS or payments: write the plan first, then a failing test, then the code.
- Keep each change to one feature. Run `pnpm check` and the related tests before saying it is done, and report what you ran.
- Never edit a migration that has already been applied. Add a new one.
- If the spec and the code disagree, or a rule here blocks the task, stop and ask.
- Ask before deploying, changing production data, sending real messages or using live payment keys.

## Development machine

A Windows 11 laptop, without WSL or Docker. Postgres 18 is installed as a Windows service on `localhost:5432`, database `delivery`.

- Scripts in `package.json` must work in both PowerShell and Linux. Use Node or `tsx` scripts, not bash syntax such as `rm -rf`, `export` or `VAR=value command`.
- Build file paths with `node:path`. Import paths must match the exact upper and lower case of the file name, because production is Linux.
- Keep line endings as LF. `.gitattributes` handles this.
- Docker files are for the server and are tested in CI, not on this laptop.
- Keep the laptop light: run only the tests you need, use one Playwright worker, stop dev servers when finished, and do not run AI models locally.

@AGENTS.md
