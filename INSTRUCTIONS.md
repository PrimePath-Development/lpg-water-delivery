# Water and LPG Delivery: Build Instructions

Working title, rename when decided. Written 23 December 2026.

**Contents**

1. Product summary
2. Users and what they need
3. How water and LPG differ
4. First version scope
5. Main flows
6. Data model
7. Ledger rules
8. Driver app and offline sync
9. Automation
10. Messaging
11. Payments
12. LPG safety and legal requirements
13. Privacy and security
14. Metrics
15. Build phases
16. Tests that must exist
17. Hosting
18. Pilot plan
19. Open decisions
20. Sources

---

## 1. Product summary

Small water refilling stations and LPG dealers take orders through Messenger, calls and texts, then track containers and debts in a notebook. They lose containers, forget who owes money, and drivers call back to ask where to go next.

This product gives them one system:

- Customers order from a web link, which also opens inside Messenger.
- Drivers get the day's stops in order, with a checklist for each.
- The owner sees how many containers each customer holds and how much each one owes.
- Offices and households on a schedule get their orders created automatically.

**Who pays:** the station owner, monthly.

**Why it can grow:** there are many small operators, and the same order, route and collect pattern fits water, LPG and later ice.

**Not in scope:** accounting, BIR invoicing, payroll, LPG refilling plant operations, and a marketplace where customers compare stations.

## 2. Users and what they need

| User | Main need | Device |
|---|---|---|
| Owner | Know today's orders, cash, debts and missing containers | Phone, sometimes a laptop |
| Staff | Enter phone and walk-in orders fast, assign drivers | Phone or laptop |
| Driver | Know the next stop, what to bring and what to collect | Low-cost Android phone, weak signal |
| Customer | Reorder in seconds and see their own balance | Any phone, often inside Messenger |
| Platform admin (us) | Set up stations, watch usage, handle support | Laptop |

Roles: `owner`, `staff`, `driver`, `platform_admin`. A person can be both owner and driver, which is common in small stations.

## 3. How water and LPG differ

The core is shared: order, route, deliver, collect the empty, collect the money. The differences belong in one `ProductLine` file per line.

| | Water | LPG |
|---|---|---|
| Typical container | 5-gallon round or slim | 2.7, 5, 11, 22 and 50 kg cylinders |
| Container belongs to | Station (lent) or customer | The brand (trademark owner) |
| Brand matters | No | Yes, for both the filled and the empty cylinder |
| Order types | Exchange, refill my own container, buy a container | Exchange same brand, exchange different brand, first cylinder with deposit |
| Usual reorder cycle | About weekly | About monthly for a household |
| Price changes | Rare | Often |
| Checks at the door | Count filled and empty | Seal, weight, leak test, then count |
| Load limit | Space on the vehicle | Weight, checked against the vehicle's rated capacity |
| Main risk | Lost containers | Safety and legal compliance |

The reorder cycles are starting guesses. Replace them with pilot data.

```ts
interface ProductLine {
  id: 'water' | 'lpg';
  orderTypes: OrderType[];
  stopChecklist: ChecklistItem[];          // what the driver must record
  validateStop(input: StopInput): Result;  // blocks completion if checks are missing
  loadWeightKg(item: OrderItem): number;
  defaultReorderDays: number;
}
```

A station can sell water, LPG or both. One order may contain both lines, and the stop then shows both checklists.

## 4. First version scope

Four features, working for both water and LPG:

1. **Order page** at `/{station-slug}`
2. **Driver checklist** with the day's stops
3. **Container count** per customer
4. **Unpaid balance** per customer

Four automations are included because they need no outside approval or message costs:

- New orders are placed on the right day's route and sorted by location.
- A load list tells the driver how many of each container to bring.
- Expected cash and containers are compared with what the driver turns in.
- The owner gets a daily summary in the app.

**Left out of the first version:** Messenger API, SMS, online payments, subscriptions, reorder reminders, live driver tracking, AI.

## 5. Main flows

### 5.1 Customer orders

1. The customer opens the link from the station's Facebook page, a QR sticker on the container, or a saved link.
2. A first-time customer enters name, mobile number, address, landmark and an optional map pin. A returning customer using their private link sees their last order, ready to repeat.
3. They choose products, quantity, order type and how many empties they will return. LPG also asks for the brand of the empty.
4. They pick a delivery day and payment method, then see the total.
5. The order is saved as `pending`. Orders from known customers in good standing are confirmed automatically. First-time customers wait for staff. From Phase 2, so do customers over their credit limit (A8).

**Done when:** a repeat order takes three taps or fewer, the page works in Messenger's browser, and submitting twice creates one order.

### 5.2 Staff enter an order

Search by name or number, repeat the last order, adjust, save. The target is under 20 seconds for a known customer, because staff do this while on a call.

### 5.3 Driver delivers

1. Open the app. Today's route is already saved on the phone.
2. Check the load list and confirm what was loaded.
3. For each stop: see the name, landmark, items, empties to collect, and amount due including old balance. Tap to open navigation in Google Maps or Waze, or tap to call.
4. At the door: record filled containers given, empties received and payment. For LPG, complete the safety checks first.
5. If the delivery fails, pick a reason: nobody home, refused, no money, wrong address, other.
6. At the end of the day: turn in cash and empties. The app shows expected and actual amounts.

### 5.4 Order status

```
pending -> confirmed -> assigned -> out_for_delivery -> delivered
   |           |            |               |
   +-----------+------------+---------------+--> cancelled
                                            |
                                            +--> failed -> rescheduled as a new stop
```

A partial delivery still counts as `delivered`, with the actual quantities saved. Charge for what was delivered, not what was ordered.

### 5.5 New station setup

1. Create the station, choose water, LPG or both, and add products and prices.
2. Import customers from CSV or enter them by hand.
3. Enter each customer's opening container count and opening balance from the notebook.
4. Add drivers and vehicles.
5. Get the order link and a printable QR sticker.

Opening counts matter. Without them, there is no baseline to prove that containers were recovered.

## 6. Data model

All tables except `stations` and platform tables have `station_id`, `id` (UUID), `created_at` and `created_by`.

| Table | Key fields | Notes |
|---|---|---|
| `stations` | name, slug, lines[], plan, paid_until, settings | The tenant |
| `users`, `memberships` | user, station, role | One person can have several roles |
| `customers` | name, phone, address, landmark, lat, lng, zone_id, type (household, office, reseller), credit_limit_centavos, container_allowance, link_token_hash, messaging_opt_out | Phone is unique within a station |
| `zones` | name, delivery_days[] | Used for route assignment |
| `container_types` | line, name, size_label, brand (nullable), tare_kg, net_kg, deposit_centavos | One row for each LPG size and brand |
| `products` | line, name, container_type_id (nullable), active | |
| `prices` | product_id, order_type, amount_centavos, effective_from | Future prices can be scheduled |
| `orders` | customer_id, status, source (web, staff, subscription, messenger), delivery_date, idempotency_key, totals | |
| `order_items` | product_id, order_type, qty_ordered, qty_delivered, unit_price_centavos, empties_expected | Price is copied here |
| `vehicles` | name, max_load_kg | |
| `compliance_documents` | kind (DOE license, sanitary permit, water test, scale calibration, driver training), subject_id, number, expires_on | Entered from Phase 1, reminders from Phase 2 |
| `routes` | date, driver_id, vehicle_id, status | One per driver per day |
| `stops` | route_id, order_id (nullable), kind (delivery, pickup), position, status, fail_reason, completed_at | One order can have several stops if an attempt fails |
| `lpg_checks` | stop_id, seal_ok, tare_kg, expected_gross_kg, actual_gross_kg, leak_test_ok, result (passed, rejected), reject_reason, photo_key | One row per cylinder. Rejected rows form the do-not-sell list. |
| `container_movements` | container_type_id, qty, from_kind, from_id, to_kind, to_id, state (full, empty), terms, reason, stop_id, client_event_id | Append-only |
| `account_entries` | customer_id, kind (charge, payment, adjustment, reversal), amount_centavos, method, reference, stop_id | Append-only, positive means the customer owes |
| `deposit_entries` | customer_id, container_type_id, kind (received, refunded, applied), amount_centavos | Append-only, kept apart from debts |
| `cash_remittances` | driver_id, date, expected_centavos, actual_centavos, note | |
| `subscriptions` | customer_id, items, frequency, weekdays[], next_date, paused_until | Phase 2 |
| `recovery_cases` | customer_id, qty_at_open, opened_reason, closed_at, qty_recovered | Phase 2 |
| `messages` | customer_id, channel, template, status, cost_centavos, provider_id | Do not store the message text |
| `automation_settings` | key, enabled, config | One row per station and automation |
| `automation_runs` | key, idempotency_key, status, result, error | Unique on station, key and idempotency_key |
| `outbox` | event, payload, status, attempts | Events sent to n8n |
| `audit_log` | actor, action, entity, before, after | Price, credit limit, adjustment and role changes |

## 7. Ledger rules

### 7.1 Containers

Each movement goes from one place to another. Places are `station`, `customer`, `supplier`, `external` (origin unknown) and `written_off`.

| What happened | From | To | State |
|---|---|---|---|
| Delivered 5 filled gallons | station | customer | full |
| Collected 4 empties | customer | station | empty |
| Opening count from the notebook | external | customer | empty |
| Customer lost 1 and paid for it | customer | written_off | empty |
| Empty LPG cylinders sent for refill | station | supplier | empty |

**Terms** record whether a container has to come back:

- `lent`: must come back
- `deposit`: comes back in return for a refund
- `customer_owned`: the customer's own, never counted as owed

**Containers owed** = moved to the customer minus moved from the customer, for `lent` and `deposit` only.

For LPG, compare the owed count **by size, across all brands**. If a customer returns a Brand B empty and receives Brand A, the count for that size does not change, but the breakdown by brand does.

If a driver collects a container the customer was not recorded as holding, first add an `external -> customer` movement for the difference with reason `found`, then record the return. Counts never go below zero, and the owner can see where the notebook was wrong.

### 7.2 Money

- **Unpaid balance** = sum of `account_entries`.
- Payments settle the oldest charge first. This is used to show how old a debt is.
- Deposits are money the station owes back. Never mix them into the unpaid balance.
- Overpayment becomes credit and applies to the next order.
- Only an owner can add an adjustment, and a reason is required.

## 8. Driver app and offline sync

- When the driver opens the app with a signal, save the full route, customers, items, balances and pins for that day.
- Every action is saved on the phone first with a UUID `client_event_id` and the device time, then sent when there is a signal.
- `POST /api/driver/sync` accepts a list of events and returns a result for each. Repeated events return the original result.
- **Never reject a delivery that already happened.** If the order was cancelled while the driver was offline, save the delivery and flag it for the owner to review.
- Show a clear status at all times: "3 not yet sent" or "All sent".
- Do not log the driver out or clear saved data while there are unsent events.
- LPG photos are optional, compressed on the phone, and uploaded after the text data.
- Route order in the first version: group by zone, then nearest next stop from the station using straight-line distance. The driver can drag to reorder. No paid map API is needed.

**Done when:** a driver completes 20 stops in airplane mode, reconnects, and every stop appears exactly once with correct counts and balances.

## 9. Automation

Two levels:

- **Auto:** runs without asking. Used only when a mistake is easy to undo.
- **Suggest:** prepares the action, and the owner approves it with one tap.

| # | Automation | Trigger | Level | Runs in | Phase |
|---|---|---|---|---|---|
| A1 | Put the order on a route and sort stops | Order confirmed | Auto | App | 1 |
| A2 | Load list by container type, with LPG weight warning | Route created or changed | Auto | App | 1 |
| A3 | Compare expected and actual cash and empties | Driver ends the day | Auto | App | 1 |
| A4 | Owner's daily summary | 7:00 PM daily | Auto | App | 1 |
| A5 | Create orders from subscriptions | 6:00 PM daily, for the next day | Auto | App | 2 |
| A6 | Predict when a customer will run out and suggest a reorder | Daily | Suggest | App | 2 |
| A7 | Open a recovery case and add a pickup stop | Daily | Suggest | App | 2 |
| A8 | Hold new orders over the credit limit | Order placed | Auto | App | 2 |
| A9 | Suggest a new date after a failed delivery | Stop failed | Suggest | App | 2 |
| A10 | Permit, license, water test and scale calibration reminders | 30, 14 and 3 days before the due date | Auto | App | 2 |
| A11 | Send confirmation, on-the-way and delivery slip messages | Order status changes | Auto | App | 3 |
| A12 | Unpaid balance reminder | Weekly | Suggest | App | 3 |
| A13 | Match a QR Ph payment to an order | Payment webhook | Auto | App | 3 |
| A14 | Turn a Messenger chat into a draft order | Message received | Suggest | n8n and AI | 4 |
| T1 | Alert our team when a job fails or a backup is missing | Event | Auto | n8n | 1 |
| T2 | Weekly metrics report to our team | Monday 8:00 AM | Auto | n8n | 1 |
| T3 | New station welcome and setup checklist | Station created | Auto | n8n | 2 |
| T4 | Station subscription due reminder | 7 and 1 days before `paid_until` | Auto | n8n | 2 |

### 9.1 Logic for the main ones

**A5, subscriptions.** The unique key is subscription plus delivery date, so running the job twice creates one order. Skip paused customers. If the customer already has an order that day, do not add another; flag it for staff.

**A6, reorder prediction.** Use simple statistics, not machine learning:

```
days_per_unit = median(days until next delivery / qty delivered), last 6 deliveries
next_due      = last delivery date + days_per_unit * last qty
```

With fewer than three past deliveries, use the product line's default. Suggest the reorder two days before `next_due`.

**A7, container recovery.** Open a case when either is true:

- The customer holds more than their allowance.
- They hold at least one container and have not ordered for twice their usual cycle, or 30 days, whichever is longer.

Suggest a pickup stop on the next route in the same zone. Close the case when the count is back within the allowance.

**A12, balance reminders.** The owner approves the list first. Send at most one every seven days, and stop after two with no response. Keep the wording polite and message only the customer, never a relative or neighbor.

### 9.2 Working with n8n

- The app writes an event to `outbox` in the same transaction as the change. The worker sends it to an n8n webhook with an HMAC signature and retries with increasing delays.
- n8n replies through `/api/internal/automation/callback`, which checks its own signature.
- n8n has no database access and holds no station tokens. Tokens passed through n8n could end up in its execution logs, which is why customer messages are sent by the app.
- Export workflows as JSON into `automation/n8n/` so they are versioned.
- **License limit:** n8n's current FAQ allows using it behind a paid product with workflows we built ourselves. It does not allow customers to build or change workflows on it. Give owners switches, not a workflow builder. Confirm by email with license@n8n.io before launch.

## 10. Messaging

### 10.1 Start without the Messenger API

In Phase 1 the station sets its Facebook page button and instant reply to its order link. This needs no approval and works on day one. **Start Meta business verification and App Review during Phase 1**, because the API version in Phase 3 depends on it.

### 10.2 Messenger limits to design for

- Normal replies are allowed for 24 hours after the customer's last action.
- The old message tags for order, account and event updates stopped working on 27 April 2026. Do not use tutorials or libraries that rely on `POST_PURCHASE_UPDATE`, `ACCOUNT_UPDATE` or `CONFIRMED_EVENT_UPDATE`.
- After 24 hours, order updates use **utility message templates**, which cannot contain promotions. They are reported as available in the Philippines. Check approval steps and cost in Meta's documentation before Phase 3.
- Reorder reminders may count as marketing. Until this is confirmed with Meta, send them by SMS or within the 24-hour window.

### 10.3 Channel order

`src/notify/` picks the first one that is allowed:

1. Messenger, if inside the 24-hour window
2. Messenger utility template, for order updates only
3. SMS, if the station has credits left
4. A ready-made message that staff can copy and send themselves

Owners and drivers get web push notifications, which are free.

### 10.4 SMS rules

- Local providers list about ₱0.50 to ₱0.56 per text before VAT. Set a monthly limit per station and show usage to the owner.
- Sender names must be registered. Allow time for this.
- Do not include links. Globe is reported to block texts that contain them. Use "Reply YES" or "Message us on Facebook" instead.
- Keep texts under 160 characters and avoid emoji and special characters, which raise the cost.

### 10.5 Limits on every message

- Quiet hours are 8:00 PM to 8:00 AM, except for a delivery happening now.
- One non-order message per customer every three days.
- "STOP" opts the customer out right away.

## 11. Payments

**Phase 1:** cash, or a transfer to the station's own GCash, Maya or bank QR code. The driver shows the station's QR image and enters the reference number. The payment is marked `unverified` until the owner confirms it.

**Phase 3:** dynamic QR Ph codes, for example through PayMongo. Each station connects **its own** merchant account. A code is tied to one order and expires, and a webhook confirms payment. Verify the webhook signature, save the provider event ID as a unique key, and never trust the browser redirect as proof of payment. PayMongo lists QR Ph at 1.34% per transaction.

**Never** collect customer money into our account and pass it on. That could make us a regulated payment operator.

**Station subscriptions:** track `plan` and `paid_until` by hand during the pilot. When a station is late, show a notice, then make the dashboard read-only after a grace period. Never block a driver in the middle of a route, and always allow data export.

## 12. LPG safety and legal requirements

This is a product checklist, not legal advice. Confirm it with the DOE or a lawyer before the first LPG station goes live. Section numbers refer to Republic Act No. 11592, the LPG Industry Regulation Act.

| Requirement | What the app does |
|---|---|
| A license to operate is needed for each outlet (Sec. 24) | Store the license number and expiry, and send reminders. LPG selling stays off until these are entered. |
| Dealers must deliver the correct weight (Sec. 21) | Record tare, expected and actual gross weight for each cylinder |
| A broken or missing seal counts as evidence of underfilling (Sec. 39) | Seal check is required. A failed check blocks delivery of that cylinder. |
| Unsafe or substandard cylinders cannot be sold (Sec. 38) | "Reject cylinder" button with a reason and photo. The cylinder goes on the do-not-sell list. |
| Vehicles cannot be loaded beyond rated capacity (Sec. 38) | A2 adds up the gross weight and warns when it passes `max_load_kg` |
| Drivers and attendants need training in proper handling (Sec. 15) | Store each driver's training date. Warn when it is missing. |
| The cylinder belongs to the trademark owner (Sec. 28) | Never show an LPG cylinder as sold to the customer |
| Refusing to refund a cylinder deposit is prohibited (Sec. 38) | Deposits are tracked separately and can always be refunded |
| Customers may exchange an empty of a different brand (Sec. 4) | Support different-brand exchange. Any extra fee is set by the owner, who must check it against DOE program rules. |

### 12.1 LPG checklist at the door

1. Seal is intact and matches the brand.
2. Cylinder has no visible damage.
3. Weight is shown to the customer and recorded.
4. After connecting: soapy water test, no bubbles.
5. Empty cylinder received, with brand and size recorded.

### 12.2 Gas leak reports

The order page, customer link and Messenger bot all have a "May amoy ng gas" (I smell gas) button. Tapping it, or sending words such as `leak`, `tagas`, `singaw` or `amoy gas`:

1. Shows the safety message at once: do not light anything or touch switches, close the valve if it is safe to do so, open doors and windows, leave the area, and call 911 or the local fire station.
2. Sends the owner a high-priority alert with the customer's name, number and address.
3. Stops all automated replies in that chat until a person takes over.

The safety message must work without n8n, AI or the message queue. Have the Bureau of Fire Protection or the LPG supplier review the wording before launch.

### 12.3 Water stations

Store the sanitary permit and water test dates, and send reminders through A10. Requirements and test schedules should be confirmed with the local health office. The owner enters the due dates.

## 13. Privacy and security

- Customer data falls under the Data Privacy Act (RA 10173). The station decides how the data is used, and we process it for them. Put this in the station agreement and publish a privacy notice on the order page.
- Collect only what a delivery needs: name, number, address, landmark, pin.
- Customers get a private link with a long random token. Store only its hash. Staff can replace it.
- Entering a phone number on the order page must never reveal whether that customer exists.
- Limit order submissions by phone number and IP address. Add a bot check only if abuse appears.
- Drivers see only their own route for the day.
- Driver login uses a phone number and a 6-digit PIN, with lockout after repeated failures. Owners can sign out a lost phone.
- Encrypt station tokens in the database. Keep secrets in environment variables, never in the repo.
- Verify signatures on every incoming webhook.
- An owner can export their data at any time, and can delete a customer's personal details. Ledger rows stay, with the customer made anonymous.

## 14. Metrics

These are the proof for investors. Agree on the definitions before the pilot and do not change them afterwards.

| Metric | Definition |
|---|---|
| **Stations using it** | Stations with at least 10 delivered orders in the last 7 days |
| **Orders per station per week** | Delivered orders in a Monday to Sunday week, per active station. Report the median and the average. |
| **Containers recovered** | Containers returned while a recovery case is open. Normal exchanges do not count. |

Before Phase 2 there are no recovery cases. Until then, report the change in total containers owed against each station's opening count.

Also track:

- Old debt collected: payments on charges more than 30 days old
- Share of orders customers placed themselves
- Delivery success on the first attempt
- Stations still active after 4, 8 and 12 weeks
- Stations paying, and monthly revenue

Report water and LPG separately. Exclude demo stations.

## 15. Build phases

Finish and check each phase before starting the next.

### Phase 0: Setup

- Repo, scripts, and CI on Linux
- Local Postgres 18 on Windows, without Docker or WSL. Docker Compose files are for the server and are built in CI.
- Schema for the core tables, RLS policies, tenant isolation test
- Login and roles
- Seed: one demo station selling water and LPG, 30 customers, 2 drivers, opening counts and balances

**Done when:** `pnpm db:migrate` and `pnpm db:seed` work from a clean clone on Windows, CI passes, and the isolation test fails if a policy is removed.

### Phase 1: First version

Build in this order, because each step depends on the one before:

1. Container, account and deposit ledgers in `src/domain/`, with tests and no screens
2. Products, prices and customers, with CSV import and opening balances
3. Staff order entry
4. Routes, stops, load list (A1, A2)
5. Driver app with offline sync, including LPG checks
6. End-of-day comparison (A3) and daily summary (A4)
7. Public order page and customer private link
8. Metrics page for our team, plus T1 and T2

**Done when:** one real station runs a full week on it without going back to the notebook.

### Phase 2: Keep customers and recover containers

Subscriptions (A5), reorder prediction (A6), recovery cases (A7), credit hold (A8), failed delivery handling (A9), compliance reminders (A10), station onboarding (T3, T4).

**Done when:** subscription orders need no manual entry for two weeks, and recovery cases show real returned containers.

### Phase 3: Messages and online payment

Messenger API, SMS, order updates (A11), balance reminders (A12), QR Ph (A13).

**Done when:** Meta has approved the app, messages follow every limit in Section 10, and QR payments match orders without manual work.

### Phase 4: Growth

AI order drafts (A14), ice as a third line, multiple branches, stock at the station and on vehicles, a native driver app if background location is truly needed.

For A14, the AI returns structured data only: products, quantity, date and a confidence score. The customer sees "5 round gallons, tomorrow morning, ₱175. Tama po ba?" and taps to confirm. Low confidence goes to staff. Treat chat text as data, never as instructions to the AI.

## 16. Tests that must exist

**Ledgers**
- Deliver 5, collect 3: the customer owes 2 more.
- Collect more than recorded: a `found` movement is added and the count is not negative.
- Exchange an LPG cylinder for a different brand: the count for that size is unchanged.
- A reversal returns the balance to exactly what it was.
- Random sequences of events: the cached balance always equals the ledger sum.

**Safety and sync**
- The same sync event sent three times has the effect of one.
- If saving the payment fails, the container movement is not saved either.
- An LPG stop without a weight or seal check cannot be completed, including through the API.
- A delivery synced for a cancelled order is saved and flagged.
- A gas leak message shows the safety text with n8n and the job queue turned off.

**Tenancy and time**
- Station A cannot read or write station B's data in any tenant table.
- An order placed at 11:30 PM in Manila gets the correct delivery date.
- Running the subscription job twice creates one order.
- A price change does not affect an order already placed.

**End to end**
- Customer orders, staff confirm, driver delivers offline, owner sees the correct count and balance.

## 17. Hosting

- One small AWS server in Singapore running Docker Compose: web app, worker, Postgres and Caddy for HTTPS. Keep n8n on its own server so a heavy workflow cannot slow down orders.
- Photos go to a private S3 bucket and are opened with short-lived links.
- Back up the database to S3 every night and keep 30 days. **Test a restore every month.**
- Use separate staging and production environments. Staging never sends real messages.
- Track errors with personal details removed.
- Move Postgres to RDS when paying stations depend on it.
- Free-tier limits and credits expire. Set an AWS billing alert on the first day.

Environment variables:

```
DATABASE_URL               app role, does not own tables
DATABASE_MIGRATION_URL     owner role, migrations only
AUTH_SECRET
ENCRYPTION_KEY             station tokens
APP_URL
S3_BUCKET, S3_REGION
N8N_WEBHOOK_URL, N8N_SIGNING_SECRET, N8N_CALLBACK_SECRET
WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY
META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN     Phase 3
SMS_PROVIDER, SMS_API_KEY, SMS_SENDER_NAME          Phase 3
```

## 18. Pilot plan

1. **Before coding:** visit three water stations and two LPG dealers. Photograph their notebook pages with permission and with customer names covered. The notebook shows what the screens need.
2. **First station:** water, with one or two drivers and a willing owner. Water carries less risk, so prove the ledgers and offline sync there first.
3. **Second station:** LPG, after the Section 12 review.
4. Sit with the owner on day one to enter opening counts, and ride along with a driver for one full route.
5. Run the notebook and the app side by side for one week. Compare counts every evening.
6. Ask for payment after four weeks, even a small amount. A paying station is stronger proof than a free one.

## 19. Open decisions

| Decision | Suggested default |
|---|---|
| Product name and domain | Check for existing businesses with the same name first |
| Monthly price | Ask pilot owners what a lost container and an unpaid order cost them, then price below that |
| Who pays for SMS | The station, with a small number included |
| Open source or private | Private during the pilot. Decide before the repo is public. |
| Different-brand LPG exchange fee | Off until the owner confirms the DOE program rules |
| Allowed weight difference for LPG | Ask the DOE or the supplier. Do not guess a number. |

## 20. Sources

Checked 23 December 2026. Check again before building the related phase.

- LPG law: [Republic Act No. 11592, Senate library](https://issuances-library.senate.gov.ph/legislative-issuance/republic-act-no-11592)
- LPG rules: [Implementing rules, JDC 2022-05-0001](https://legacy.doe.gov.ph/sites/default/files/pdf/issuances/jdc2022-05-0001.PDF) and [Exchange and swapping guidelines, JDC 2022-11-0002](https://doe.gov.ph/laws-and-issuances/joint-department-circular-no-jdc2022-11-0002). These were found but not read in full.
- Messenger limits: [DRS, Messenger 24-hour rule for Philippine businesses](https://drs.ph/insights/messenger-24-hour-rule). This is a secondary source. Confirm in Meta's own documentation.
- n8n license: [n8n license FAQ](https://docs.n8n.io/n8n-community-license/community-license/license-faq)
- QR Ph: [PayMongo QR Ph documentation](https://docs.paymongo.com/docs/payment-acceptance-qr-ph) and [published rates](https://developers.paymongo.com/docs/pricing)
- SMS: [Semaphore pricing](https://www.semaphore.co) and [Philippine SMS guidance](https://www.sent.dm/resources/ph-sms-guidance)
