# Water and LPG Delivery

Working title. Order, delivery and container-tracking software for Philippine water refilling stations and LPG dealers. Station owners pay a monthly subscription. Their customers order from a web link and never install an app.

- **Spec:** [INSTRUCTIONS.md](INSTRUCTIONS.md). Section numbers below (§) refer to it.
- **Rules for working in this repo:** [CLAUDE.md](CLAUDE.md). Read the "Rules that protect the data" before touching ledgers, sync, RLS or payments.
- **This file:** how to run the project, and the order in which it is built, phase by phase and feature by feature.

## Status

- **Current phase:** Phase 0 (setup)
- **Work branch:** `feature/database-and-rls` is finished (0.4 to 0.6) and waiting for review before it merges into `dev`
- **Next feature:** 0.7 Job worker, on `dev` after the merge

## Getting started (Windows laptop)

You need:

- Node.js 26.15.1 (LTS), the version in `.node-version`
- pnpm 12.30.1, the version in `package.json` under `packageManager`
- PostgreSQL 18 running as a Windows service on `localhost:5432`, with a database named `delivery`

No Docker or WSL is needed for development. Docker files are for the server and are built in CI.

```bash
pnpm install
cp .env.example .env    # then fill in the passwords, see below
pnpm db:setup           # once: creates the database roles and databases
pnpm db:migrate
pnpm dev                # http://localhost:3000
```

In `.env`, choose a long random password for `delivery_app` and one for `delivery_owner`. Put your own `postgres` superuser password in `DATABASE_ADMIN_URL`. Only `pnpm db:setup` uses that login, to create the two roles and the `delivery` and `delivery_test` databases. The app logs in as `delivery_app`, which owns no tables and cannot create or change them. Migrations log in as `delivery_owner`.

Database tests reset `delivery_test` on every run. They never touch `delivery`. To run only the tests that need no database, use `pnpm test --project unit`.

### Commands

Each command is created by the feature named next to it. Until that feature is on `dev`, the command does not exist yet.

| Command | What it does | Added in |
|---|---|---|
| `pnpm dev` | Runs the web app | already there |
| `pnpm check` | Typecheck and lint | 0.1 |
| `pnpm test` | Unit and database tests (Vitest). Add a path to run one file, or `--project unit` to skip the database. | 0.1, 0.4 |
| `pnpm test:e2e` | Main user flows (Playwright, one worker) | 0.1 |
| `pnpm db:setup` | Once per machine: creates the database roles and databases | 0.4 |
| `pnpm db:generate` | Creates a migration from schema changes | 0.4 |
| `pnpm db:migrate` | Applies migrations | 0.4 |
| `pnpm worker` | Runs background jobs (pg-boss) | 0.7 |
| `pnpm db:seed` | Demo station that sells both water and LPG | 0.10 |

## How to work: the `dev` branch, plus branches for major features

Features are still built one at a time, in the order listed below. What changes is where they are committed.

| Branch | What goes there |
|---|---|
| `master` | Finished phases only. Nothing is committed to it directly. |
| `dev` | All day-to-day work. Smaller features are committed straight to `dev`. |
| `feature/<name>` | One major feature. It is made from `dev` and merged back into `dev` when it is finished and reviewed. |

**Major features** are marked with their branch name in the plan below, and every other feature says "on `dev`". A major feature either builds one large piece of the product from several of the features below, or touches ledgers, RLS, driver sync, payments, login or LPG safety. Its features are built one at a time on the same branch. Branch names are `feature/` followed by lowercase words joined by hyphens, such as `feature/ledgers`.

1. **Pick the next unchecked feature.** Do not skip ahead, and do not build anything from a later phase unless asked.
2. **Get on the right branch:**

   ```bash
   git switch dev
   git pull

   # Only for the first feature of a major feature:
   git switch -c feature/<name>
   # Later features of the same major feature: git switch feature/<name>
   ```

3. **Read the spec sections** listed for the feature. Do not load all of INSTRUCTIONS.md for a small change.
4. **For ledgers, driver sync, RLS or payments:** write the plan first, then a failing test, then the code. This applies on `dev` too.
5. **Keep each commit to one feature.** Anything else you notice gets noted and done later as its own feature.
6. **Before calling it done:** run `pnpm check` and the tests for the feature, and write down what you ran. CI must pass after you push.
7. **Tick the feature's box in this README** and update the Status section in the same commit as the feature.
8. **When a major feature is finished:** review it, then run `git switch dev`, `git merge --no-ff feature/<name>` and `git push`, and delete the branch.
9. **When a phase is finished**, meaning every feature is ticked and the phase sign-off is done, merge `dev` into `master`. Then update the "Current phase" line in CLAUDE.md and the Status section here.

Never edit a migration that has already been applied. Add a new one.

**Adding a table that holds a station's data:** build it with `stationColumns()` and `stationRules()` from `src/db/schema/station-scoped.ts`. Point at other station tables with `sameStation()`, never `.references()`. Run `pnpm db:generate` and read the SQL: drizzle-kit can put a new unique key after the foreign keys that need it, so move it up if so. Force row-level security on the new table (`ALTER TABLE "<table>" FORCE ROW LEVEL SECURITY;`) in that migration, or in a custom one right after it (`pnpm db:generate --custom`), because drizzle-kit cannot. Then add a fixture for the table in `tests/db/tenant-fixtures.ts`. The tenant isolation test finds the table on its own and fails until all of this is done. A table that holds no station's data goes in `PLATFORM_TABLES` in `tests/db/isolation.ts`, with the reason. An append-only table also goes in the list in `src/db/append-only.db.test.ts` and gets the triggers from migration 0004.

---

## Major feature branches

Everything not listed here is committed straight to `dev`.

| Branch | Features | Phase |
|---|---|---|
| `feature/database-and-rls` | 0.4 to 0.6 | 0 |
| `feature/auth` | 0.8, 0.9 | 0 |
| `feature/ledgers` | 1.1 to 1.3 | 1 |
| `feature/staff-order-entry` | 1.9 | 1 |
| `feature/driver-app` | 1.12 to 1.15 | 1 |
| `feature/public-order-page` | 1.18 to 1.20 | 1 |
| `feature/subscriptions` | 2.1 | 2 |
| `feature/container-recovery` | 2.3 | 2 |
| `feature/messaging` | 3.1 to 3.3 | 3 |
| `feature/qr-ph-payments` | 3.6 | 3 |
| `feature/ai-order-drafts` | 4.1 | 4 |
| `feature/multi-branch` | 4.3 | 4 |
| `feature/stock-tracking` | 4.4 | 4 |

---

## Phase 0: Setup

**Done when:** `pnpm db:migrate` and `pnpm db:seed` work from a clean clone on Windows, CI passes, and the isolation test fails if a policy is removed. (§15)

- [x] **0.1 Project tooling** · on `dev`
  Pin every dependency to an exact version, and make pnpm save new ones exactly. Add `pnpm check` (route types, typecheck, lint), `pnpm test` (Vitest) and `pnpm test:e2e` (Playwright, one worker, with a smoke test). Strict TypeScript that also enforces the exact case of file names. A test that fails if a `package.json` script uses syntax that breaks on Windows or Linux.
  *Done when:* `pnpm check`, `pnpm test` and `pnpm test:e2e` pass on Windows.

- [x] **0.2 CI pipeline** · on `dev`
  GitHub Actions on Ubuntu: install from the frozen lockfile, then `pnpm check`, `pnpm test` and `pnpm build`. Node version pinned in `.node-version`. A feature that adds a new kind of test (database, Docker) also adds it to CI.
  *Done when:* CI passes on a pushed branch.

- [x] **0.3 Translations and app shell** · on `dev`
  next-intl with English (`en`) and Filipino (`fil`) message files. Filipino is the default on driver screens. Replace the starter page with placeholder pages for the order page, owner dashboard and driver app routes. Pages live under a hidden `[locale]` folder, and `src/proxy.ts` serves each URL from the saved language, so URLs never show it. A test that both language files have the same keys. (CLAUDE.md "Interface")
  *Done when:* every visible string comes from the message files and the key test passes.

- [x] **0.4 Database foundation** · `feature/database-and-rls`
  Drizzle config, `.env.example` with the variables from §17, and environment checks with zod. Two Postgres roles: an owner role for migrations and an app role that does not own the tables. `pnpm db:generate` and `pnpm db:migrate` as Node scripts. A one-time local setup script for the roles and a separate test database. A `withStation()` helper that runs queries in a transaction that sets `app.station_id`. (§6, §17)
  *Done when:* `pnpm db:migrate` runs on an empty local database, and the app role cannot create or change tables.

- [x] **0.5 Tenant isolation** · `feature/database-and-rls`
  The `stations` table, `zones` as the first table that belongs to a station, and the row-level security pattern: every tenant table has `station_id`, RLS switched on and forced, and a policy on `app.station_id` through `current_station_id()`, which returns nothing outside `withStation()`. One test finds every table with a `station_id` column and proves station A cannot read or write station B's rows. Plan, then failing test, then code. (§6, §13, CLAUDE.md rule 6)
  *Done when:* the isolation test passes, and fails when any single policy is dropped.

- [x] **0.6 Core schema** · `feature/database-and-rls`
  The tables Phase 1 needs from §6: customers, container types, products, prices, orders, order items, vehicles, compliance documents, routes, stops, LPG checks, the three ledgers, cash remittances, automation settings and runs, outbox and audit log. Money in integer `*_centavos` columns, delivery days as `date`. Every reference between station tables includes `station_id`, so no row can point at another station's row. The ledgers and the audit log are append-only: the app role can only insert into and read them, and a trigger refuses changes from every role. A reversal points at the entry it reverses, with a reason and a user. Tables for later phases (`subscriptions`, `recovery_cases`, `messages`) wait for their phase. (§6, §7)
  *Done when:* the isolation test covers every new table, and a test proves updates and deletes on each ledger table are refused.

- [ ] **0.7 Job worker** · on `dev`
  `pnpm worker` starts pg-boss, registers jobs from `src/jobs/` and shuts down cleanly. A shared job wrapper checks the station's off switch and writes an `automation_runs` row with an idempotency key. Each job runs for one station inside `withStation()`. Finding work across all stations, such as which stations are due a job or have unsent outbox events, happens before any station is set, so it needs a narrow database function. (§9, CLAUDE.md "Automation")
  *Done when:* a test job queued twice runs once.

- [ ] **0.8 Login and roles** · `feature/auth`
  Better Auth for owner and staff logins. Memberships with the roles `owner`, `staff`, `driver` and `platform_admin`, where one person can hold several. Role checks on the server for every dashboard page and action. Role changes are written to the audit log. Adds foreign keys to the users table from `created_by` on every station-owned table, `routes.driver_id`, `cash_remittances.driver_id` and `compliance_documents.subject_id`. These columns exist from 0.6 as plain UUIDs, so Better Auth user ids must be UUIDs. Finding which stations a user belongs to happens before `app.station_id` is set, so that lookup needs its own narrow policy or database function. (§2, §6, §13)
  *Done when:* tests show each role reaches only its own pages and actions.

- [ ] **0.9 Driver PIN login** · `feature/auth`
  Drivers sign in with a phone number and a 6-digit PIN. Lockout after repeated failures. Owners can sign out a lost phone. (§13)
  *Done when:* tests for lockout and remote sign-out pass.

- [ ] **0.10 Demo seed** · on `dev`
  `pnpm db:seed` creates one demo station, marked as demo so metrics leave it out, selling water and LPG. It adds container types (5-gallon round and slim, and LPG 2.7, 5, 11, 22 and 50 kg by brand), products and prices, zones, 2 vehicles, 2 drivers, owner and staff logins, and 30 customers with landmarks. Opening container counts and opening balances are written as ledger entries. Running it twice is safe. Row-level security is forced, so the seed writes each station's rows inside `withStation()`, even though it logs in as the owner. (§5.5, §15)
  *Done when:* `pnpm db:migrate` then `pnpm db:seed` works on an empty database on Windows.

- [ ] **0.11 Server Docker files** · on `dev`
  Dockerfile for the web app and worker. Docker Compose for the server: web, worker, Postgres 18 and Caddy. CI builds the images. Not run on the laptop. CI already runs migrations and database tests against Postgres 18 since 0.4. (§17)
  *Done when:* CI builds the images.

**Phase 0 sign-off:** clone fresh on Windows, then install, migrate and seed. Check that CI is green. Drop one RLS policy and confirm the isolation test fails. Then set CLAUDE.md to Phase 1.

---

## Phase 1: First version

**Done when:** one real station runs a full week on it without going back to the notebook. (§15)

The steps are in the spec's order, because each one depends on the one before.

### Step 1: Ledgers and product lines in `src/domain/` (tests, no screens)

- [ ] **1.1 Container ledger** · `feature/ledgers`
  Movements between `station`, `customer`, `supplier`, `external` and `written_off`, with the terms `lent`, `deposit` and `customer_owned`. Containers owed per customer, counted by size across all brands, with a breakdown by brand. Collecting more than recorded first adds a `found` movement, so counts never go below zero. Mistakes are fixed with a reversing entry that has a reason and a user. (§7.1)
  *Tests:* deliver 5 and collect 3 means 2 more owed; collecting more than recorded adds `found` and stays at zero or above; a different-brand LPG exchange leaves the count for that size unchanged.

- [ ] **1.2 Account ledger** · `feature/ledgers`
  Charges, payments, adjustments and reversals. Unpaid balance is the sum of entries. Payments settle the oldest charge first, which gives the age of each debt. Overpayment becomes credit. Only an owner can add an adjustment, and it needs a reason. (§7.2)
  *Tests:* a reversal returns the balance exactly; random sequences of events always give a cached balance equal to the ledger sum.

- [ ] **1.3 Deposit ledger** · `feature/ledgers`
  Deposits received, refunded and applied, kept apart from the unpaid balance. A deposit can always be refunded. An LPG cylinder is never shown as sold to the customer. (§7.2, §12)

- [ ] **1.4 Product lines** · on `dev`
  The `ProductLine` interface with `water.ts` and `lpg.ts`: order types, the stop checklist, `validateStop`, `loadWeightKg` and default reorder days. One order can hold both lines. A test that fails if code outside `src/domain/lines/` branches on a line id. (§3)

### Step 2: Station, products, prices and customers

- [ ] **1.5 Station setup** · on `dev`
  Station profile and lines (water, LPG or both). Compliance documents with numbers and expiry dates: DOE license, sanitary permit, water test, scale calibration and driver training. Vehicles with `max_load_kg`. Drivers, with a warning when the training date is missing. LPG selling stays off until a DOE license is entered. Station slugs use lowercase letters, numbers and hyphens only, and cannot be `api`, `dashboard`, `driver`, `fil` or `en`, because those paths are taken. (§5.5, §12)

- [ ] **1.6 Products and prices** · on `dev`
  Container types, products and a price for each order type. Future prices can be scheduled with `effective_from`. Every price change is written to the audit log. (§6)

- [ ] **1.7 Customers** · on `dev`
  Add, edit and search by name or phone. Address with a required landmark and an optional map pin. Zones with delivery days. Customer type, credit limit and container allowance. A phone number is unique within a station. Credit limit changes are written to the audit log. (§6, §13)

- [ ] **1.8 Customer import and opening balances** · on `dev`
  CSV import with a preview and an error for each bad row. Opening container counts (`external` to `customer`) and opening balances from the notebook, written to the ledgers. (§5.5, §7.1)

### Step 3: Staff order entry

- [ ] **1.9 Staff order entry** · `feature/staff-order-entry`
  Search, repeat the last order, adjust and save, in under 20 seconds for a known customer. Order types come from the product line. Empties to collect, and the brand of an LPG empty. Prices are copied onto the order. Idempotency key. The order statuses from §5.4, including cancel. Delivery date in Manila time. Known customers in good standing are confirmed automatically, and first-time customers wait for staff. (§5.2, §5.4)
  *Tests:* a price change does not affect an order already placed; an order placed at 11:30 PM Manila time gets the correct delivery date; submitting twice creates one order.

### Step 4: Routes and load list

- [ ] **1.10 Route planning (A1)** · on `dev`
  One route per driver per day. Confirmed orders go onto the right day's route automatically. Stops are grouped by zone, then sorted by nearest next stop from the station using straight-line distance. Staff can drag to reorder and change the driver or vehicle. No paid map API. (§8, §9)

- [ ] **1.11 Load list (A2)** · on `dev`
  How many of each container type to bring, recalculated when the route changes. Total gross weight, with a warning when it passes the vehicle's `max_load_kg`. (§9, §12)

### Step 5: Driver app with offline sync

- [ ] **1.12 Driver PWA** · `feature/driver-app`
  An installable web app built with Serwist that works offline, with a Dexie store on the phone. With a signal, it saves the day's route, customers, items, balances and pins. It always shows the sync status, such as "3 not yet sent" or "All sent". It never logs out or clears data while events are unsent. Drivers see only their own route for the day. Large one-hand buttons, readable in sunlight, Filipino by default. (§8, §13)

- [ ] **1.13 Driver sync** · `feature/driver-app`
  `POST /api/driver/sync` takes a list of events, each with a `client_event_id` and the device time, and returns a result for each one. A repeated event returns its original result. One event can make several rows, so the unique `client_event_id` key goes on a table of received events, not on `container_movements`. Completing a stop is one transaction. A delivery that already happened is never rejected: if the order was cancelled while the driver was offline, the delivery is saved and flagged for the owner. Plan, then failing test, then code. (§8, CLAUDE.md rules 4 and 5)
  *Tests:* the same event sent three times has the effect of one; if saving the payment fails, the container movement is not saved either; a delivery synced for a cancelled order is saved and flagged.

- [ ] **1.14 Driver stop flow** · `feature/driver-app`
  Confirm the load list. For each stop: name, landmark, items, empties to collect and amount due including old balance. Buttons to open Google Maps or Waze and to call. Record filled containers given, empties received and payment: cash, or a transfer reference that stays `unverified` until the owner confirms it. Account entries cannot be changed, so the confirmation is saved as its own record. A partial delivery charges for what was delivered. Failure reasons, and a failed stop is rescheduled as a new stop. (§5.3, §5.4, §11)

- [ ] **1.15 LPG door checks** · `feature/driver-app`
  For each cylinder: seal, visible damage, tare, expected and actual gross weight, and leak test. A "Reject cylinder" button with a reason and an optional photo puts the cylinder on the do-not-sell list. Photos are compressed on the phone and uploaded after the text data. The stop cannot be completed until the checks are recorded, and no role can skip them. (§12, §12.1)
  *Test:* an LPG stop without a weight or seal check cannot be completed, including through the API.

### Step 6: End of day

- [ ] **1.16 End-of-day check (A3)** · on `dev`
  When the driver ends the day, expected and actual cash and empties are compared and saved as a cash remittance. The owner sees any difference and confirms unverified transfer payments. (§5.3, §9)

- [ ] **1.17 Daily summary (A4)** · on `dev`
  A job at 7:00 PM Manila time builds the owner's in-app summary: orders, cash, debts and missing containers. It has an off switch per station and a log entry for each run. (§9)

### Step 7: Public order page and private link

- [ ] **1.18 Public order page** · `feature/public-order-page`
  `/{station-slug}`, usable inside Messenger's built-in browser. First-time customers enter name, mobile number, address, landmark and an optional pin. They choose products, quantity, order type and empties, plus the brand of an LPG empty, then a delivery day and payment method, and see the total. Privacy notice. Entering a phone number never reveals whether the customer exists. Submissions are limited by phone number and IP address. Submitting twice creates one order. The station gets its order link and a printable QR sticker. The page finds the station by its slug before any station is set, so it needs a narrow database function that returns only the station id for a slug. Station details are only known at request time, so they stream in inside `<Suspense>`, which needs JavaScript to appear. Messenger's browser runs JavaScript, but check the page there. (§5.1, §5.5, §13)

- [ ] **1.19 Customer private link** · `feature/public-order-page`
  A long random token, with only its hash stored. Staff can replace it. The link is opened before any station is set, so finding the customer from the token needs a narrow database function, like the slug lookup in 1.18. It shows the last order ready to repeat in three taps or fewer, and the customer's own container count and balance. No balance, address or history is ever shown from a phone number alone. (§5.1, §13)

- [ ] **1.20 Gas leak report** · `feature/public-order-page`
  A "May amoy ng gas" button on the order page and the private link. It shows the safety message at once, from static content. It sends the owner a high-priority alert (in-app and web push) with the customer's name, number and address. No bot or AI is involved. (§12.2, CLAUDE.md "Water and LPG")
  *Test:* the safety message shows with n8n and the job queue turned off.

### Step 8: Metrics and team automations

- [ ] **1.21 Platform metrics** · on `dev`
  A page for `platform_admin` using the §14 definitions exactly. Water and LPG are reported separately, and demo stations are left out. Until Phase 2, it shows the change in total containers owed against each station's opening count. (§14)

- [ ] **1.22 n8n outbox** · on `dev`
  Events are written to `outbox` in the same transaction as the change. The worker sends them to n8n with an HMAC signature and retries with increasing delays. `/api/internal/automation/callback` checks its own signature. The product keeps working when n8n is down. (§9.2)

- [ ] **1.23 Team alerts (T1, T2)** · on `dev`
  T1 alerts our team when a job fails or a backup is missing. T2 sends a weekly metrics report on Monday at 8:00 AM. Both workflows are exported as JSON into `automation/n8n/`. (§9, §9.2)

**Phase 1 sign-off:** the end-to-end test passes (a customer orders, staff confirm, a driver delivers offline, and the owner sees the correct count and balance). A driver completes 20 stops in airplane mode, reconnects, and every stop appears exactly once. Then run the pilot week (§18).

---

## Phase 2: Keep customers and recover containers

**Done when:** subscription orders need no manual entry for two weeks, and recovery cases show real returned containers. (§15)

- [ ] **2.1 Subscriptions (A5)** · `feature/subscriptions`
  The `subscriptions` table. At 6:00 PM a job creates the next day's orders. The unique key is subscription plus delivery date. Paused customers are skipped. If the customer already has an order that day, no second one is added and staff are told. (§9.1)
  *Test:* running the job twice creates one order.

- [ ] **2.2 Reorder prediction (A6)** · on `dev`
  Median days per unit over the last 6 deliveries, or the product line's default with fewer than 3. A reorder suggestion two days before the due date, which the owner approves with one tap. (§9.1)

- [ ] **2.3 Container recovery (A7)** · `feature/container-recovery`
  The `recovery_cases` table. A case opens when a customer holds more than their allowance, or has not ordered for twice their usual cycle or 30 days, whichever is longer. It suggests a pickup stop on the next route in the same zone and closes when the count is back within the allowance. The "containers recovered" metric switches to counting returns during open cases. (§9.1, §14)

- [ ] **2.4 Credit hold (A8)** · on `dev`
  New orders from customers over their credit limit wait for staff instead of being confirmed automatically. (§5.1, §9)

- [ ] **2.5 Failed delivery follow-up (A9)** · on `dev`
  After a failed stop, suggest a new date, which the owner approves. (§9)

- [ ] **2.6 Compliance reminders (A10)** · on `dev`
  Reminders 30, 14 and 3 days before a permit, license, water test or scale calibration is due. (§9, §12, §12.3)

- [ ] **2.7 Station onboarding (T3, T4)** · on `dev`
  T3 sends a welcome and setup checklist when a station is created. T4 reminds the station 7 days and 1 day before `paid_until`. (§9)

---

## Phase 3: Messages and online payment

**Done when:** Meta has approved the app, messages follow every limit in §10, and QR payments match orders without manual work. (§15)

- [ ] **3.1 Notification core** · `feature/messaging`
  `src/notify/` becomes the only way to message customers. It picks the channel in the §10.3 order. It enforces quiet hours (8:00 PM to 8:00 AM, except a delivery happening now), one non-order message per customer every three days, and "STOP" opt-outs. The `messages` table never stores message text. As a fallback, staff get a ready-made message to copy and send. (§10)

- [ ] **3.2 Messenger API** · `feature/messaging`
  Webhook with signature check. Tracks the 24-hour window. Order updates after 24 hours use utility message templates, never the message tags that stopped working in April 2026. Gas leak words (`leak`, `tagas`, `singaw`, `amoy gas`) show the safety message, alert the owner and stop automated replies in that chat until a person takes over. (§10.2, §12.2)

- [ ] **3.3 SMS** · `feature/messaging`
  A provider adapter with a registered sender name. A monthly limit per station, with usage shown to the owner. Code rejects texts that contain links, run past 160 characters or use emoji and special characters. (§10.4)

- [ ] **3.4 Order updates (A11)** · on `dev`
  Confirmation, on-the-way and delivery slip messages when an order's status changes. (§9, §10)

- [ ] **3.5 Balance reminders (A12)** · on `dev`
  The owner approves the list first. At most one reminder every seven days, stopping after two with no response. Polite wording, sent only to the customer. (§9.1)

- [ ] **3.6 QR Ph payments (A13)** · `feature/qr-ph-payments`
  Each station connects its own PayMongo account, with its keys encrypted using `ENCRYPTION_KEY`. A dynamic QR code tied to one order, with an expiry. The webhook signature is verified and the provider event ID is a unique key. A browser redirect never counts as proof of payment. Customer money never passes through our account. (§11)

---

## Phase 4: Growth

- [ ] **4.1 AI order drafts (A14)** · `feature/ai-order-drafts`
  n8n and AI turn a Messenger chat into structured data only: products, quantity, date and a confidence score. The customer sees a summary such as "5 round gallons, tomorrow morning, ₱175. Tama po ba?" and taps to confirm. Low confidence goes to staff. Chat text is treated as data, never as instructions. (§15)

- [ ] **4.2 Ice as a third line** · on `dev`
  One new file in `src/domain/lines/` plus seed data. If anything else has to change, the product line design needs fixing first. (§3)

- [ ] **4.3 Multiple branches** · `feature/multi-branch`

- [ ] **4.4 Station and vehicle stock** · `feature/stock-tracking`

- [ ] **4.5 Native driver app**: only if background location is truly needed. Decide before starting.

---

## Where the required tests come from

Every test in §16 must exist. This is the feature that adds each one.

| Test (§16) | Feature |
|---|---|
| Deliver 5, collect 3: the customer owes 2 more | 1.1 |
| Collect more than recorded: `found` movement added, count not negative | 1.1 |
| Different-brand LPG exchange: count for that size unchanged | 1.1 |
| A reversal returns the balance to exactly what it was | 1.2 |
| Random event sequences: cached balance equals the ledger sum | 1.2 |
| The same sync event sent three times has the effect of one | 1.13 |
| If saving the payment fails, the container movement is not saved | 1.13 |
| An LPG stop without weight or seal check cannot be completed, including through the API | 1.15 |
| A delivery synced for a cancelled order is saved and flagged | 1.13 |
| A gas leak message shows the safety text with n8n and the job queue off | 1.20 |
| Station A cannot read or write station B's data in any tenant table | 0.5, extended by every new table |
| An order placed at 11:30 PM Manila time gets the correct delivery date | 1.9 |
| Running the subscription job twice creates one order | 2.1 |
| A price change does not affect an order already placed | 1.9 |
| End to end: customer orders, staff confirm, driver delivers offline, owner sees correct count and balance | Phase 1 sign-off |

## Work outside the code

These are not branches, but phases depend on them. (§10.1, §9.2, §12, §17, §18)

| When | Task |
|---|---|
| Phase 0 | Decide whether the GitHub repo stays public. §19 suggests keeping it private during the pilot. |
| Before Phase 1 | Visit three water stations and two LPG dealers, and photograph notebook pages with permission and names covered |
| During Phase 1 | Start Meta business verification and App Review, because Phase 3 depends on them |
| Before the first LPG station | Have the DOE or a lawyer review §12, and the Bureau of Fire Protection or the LPG supplier review the gas leak wording |
| Before launch | Confirm the n8n license by email with license@n8n.io |
| Before Phase 3 | Check Meta's utility template approval and cost, and register the SMS sender name |
| First day on AWS | Set a billing alert |

## Not yet placed in a phase

The spec asks for these but does not say which phase they belong to. Decide before the Phase 1 pilot.

- **Hosting for the pilot:** AWS server in Singapore, staging and production, nightly S3 backups kept 30 days with a monthly restore test, and error tracking with personal details removed. (§17)
- **Data export and customer erasure:** an owner can export their data at any time and remove a customer's personal details, keeping ledger rows with the customer made anonymous. (§13)
- **Station subscription status:** a notice when a station is late, then a read-only dashboard after a grace period, never blocking a driver mid-route. (§11)
- **Open decisions** in §19: product name, monthly price, SMS costs, open source or private, the different-brand exchange fee and the allowed LPG weight difference.
