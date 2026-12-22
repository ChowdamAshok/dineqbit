# DineQbit - multi-restaurant platform (one deployment, many restaurants)

## Neon database
1. In Neon > SQL Editor run ONCE (wipes old test data and prepares a clean schema):
   DROP SCHEMA public CASCADE; CREATE SCHEMA public;
2. Fill backend/local.properties (see local.properties.example): Neon URL/user/password, JWT_SECRET, SUPER_EMAIL, SUPER_PASSWORD.

## Run
- Backend: cd backend && mvn clean spring-boot:run
- Admin panel: npm install && npm run dev  (http://localhost:5174)

## Onboarding a restaurant
1. Sign in to the admin panel with SUPER_EMAIL / SUPER_PASSWORD -> Restaurants -> Add restaurant.
2. Give the restaurant its admin email + password. It signs in to the same admin panel and sees ONLY its own data.
3. Each restaurant prints its own QR codes (Tables & QR Codes). The QR contains the restaurant code, e.g. /?r=K7M2QX&table=3
4. Kitchen staff register on the kitchen panel using the restaurant's Kitchen join code (admin > Staff).

---

## What's new in this version

**New look.** All four apps share one calm, natural design system (pine green, linen neutrals, one warm accent), light and dark themes, icon set, and smooth motion that respects "reduce motion".

**Customer app** – food search, category filter with counts, veg filter, sort (price, rating, quickest), per-dish cooking instructions ("extra masala") plus a note for the kitchen, loyalty stamps (every N served orders = 1 free starter, N is set in Settings, default 6), coupons, average wait time and a live ETA on orders, order sorting, cancel-before-accepted, refund status, fly-to-cart animation with a mini cart bar, and a table-booking link (`/?r=CODE&reserve=1`).

**Admin** – coupons, reservations, reviews with public replies, refunds (auto-created when a paid order is cancelled), PDF GST invoices, inventory, customer analytics, support tickets to the platform owner, plan & usage page.

**Kitchen** – item-by-item cooking status, a timer on every order, red "late" alerts (threshold set by the admin, longer for slow dishes), highlighted cooking instructions, cancelled-order alerts with sound, station filter, and a performance report page.

**Super admin** – plans (Free, Basic, Professional, Enterprise), monthly/yearly billing, expiry (an expired paid plan falls back to Free features), payments and MRR, usage analytics, storage monitoring, support inbox, maintenance mode, security checklist, audit trail and server log viewer, backups, and database health.

### Plans and feature access
Plans, prices and limits live in `backend/src/main/java/com/dineqbit/Plans.java` (rupee prices, `-1` = unlimited). The server enforces them: locked features return a clear "upgrade" message, and table / dish / monthly-order limits are checked on every write. **Existing restaurants get a 30-day Professional trial the first time this version starts**; change them in Super Admin → Subscriptions.

### Security
* CORS only allows the sites in `CORS_ORIGINS`. Set `APP_ENV=production` and `CORS_ORIGINS=https://admin...,https://kitchen...,https://owner...,https://order...` when you go live (the Super Admin "Health & security" page flags it if you forget).
* 5 wrong passwords lock that email on that device for 15 minutes; login, sign-up and public forms are rate limited; request bodies are capped at 256 KB.
* Passwords are now **8+ characters**. Resetting a password signs that account out everywhere. Platform-owner tokens last 8 hours.
* Security headers on every response; stack traces are never returned.
* Every sign-in, failed sign-in, plan change, refund decision, password reset, maintenance switch and backup is recorded in the audit trail (kept 90 days).

### Logging
`logs/dineqbit.log` (rolling, 10 MB per file, 14 days, 300 MB cap) plus one access-log line per API call. Passwords, tokens and query strings are never logged. Change the folder with `LOG_DIR`.

### Backups
Every night at 02:30 (server time) the whole database is exported to `backups/dineqbit-YYYYMMDD-HHMMSS.json.gz`; the newest 14 are kept. Settings: `BACKUP_DIR`, `BACKUP_KEEP`, `BACKUP_CRON`, `BACKUP_ENABLED`. Use Super Admin → Health & security → Backups to run one now, **verify** a file, or download it. Put `BACKUP_DIR` on a persistent disk and download copies regularly. These files are for safekeeping and record-level recovery; for a whole-database rollback use Neon's point-in-time restore. There is no one-click restore from these files yet.

### Database performance
Indexes for the busy queries are created on start-up, queries slower than 400 ms are logged, runaway queries are cancelled after 20 s, order lists are capped, and the Super Admin "Database" tab shows round-trip time, connection pool, cache hit rate, table sizes and the slowest endpoints, with an "Optimize now" button.

### Good to know
* New columns are added automatically on start (`ddl-auto=update`); no manual migration is needed.
* Multiple branches is listed for Enterprise but is set up manually (not built as a feature yet).
* Per-restaurant storage is **estimated** from row counts; the total database size is measured.
* The Java sources were syntax-checked here but could not be compiled against Spring (no Maven access in the build sandbox) — run `mvn spring-boot:run` once and `node smoke-test.mjs` to confirm on your machine.

---

## Update 2 — isolation, plan editor, per-restaurant tables, friendlier errors

### Every restaurant has its own tables (views) — `r_<code>`
The app stores all restaurants in shared tables (`orders`, `menu_items`, `customers` …), every row tagged with its `restaurant_id`. That is the safe, standard design: one schema to upgrade, one backup, fast queries.
So you can still **open each restaurant on its own**, the backend creates a schema per restaurant named after its code, with live views of that restaurant's rows:

```sql
select * from r_2343.orders;            -- only hotel 2343's orders
select * from r_2343.menu_items;
update r_2343.menu_items set price = 120 where name = 'Paneer Tikka';   -- can only touch hotel 2343
select * from r_4355.customers;         -- hotel 4355
```
Views exist for orders, order_items (read-only), menu_items, customers, feedback, promos, service_requests, coupons, reservations, refunds, tickets, ticket_msgs, inventory_items, subscriptions, sub_payments and staff_users. Inserts/updates through a view are limited to that restaurant (`WITH CHECK OPTION`). They are created when a restaurant is created and rebuilt on every start. In **Super Admin → Add restaurant** you can choose the code yourself (e.g. `2343`).
If you ever need physically separate tables or a database per restaurant, that is a larger redesign — ask and we can plan it.

### Prove the isolation: `isolation-test.mjs`
With the backend running:
```
cd backend
SUPER_EMAIL=you@example.com SUPER_PASSWORD=yourpass node isolation-test.mjs
```
It creates two test hotels and tries ~35 cross-hotel attacks (reading/changing orders, menu, staff, kitchen, guest tokens, coupons, plans). It prints PASS/FAIL for each and disables the test hotels afterwards.

### Plans can be edited in the app
Super Admin → Subscriptions → **Edit plans**: change names, prices, limits and the ticks, then Save. Stored in the database (`plan_FREE` … settings), applied everywhere immediately. **Restore defaults** goes back to `Plans.java`.

### Errors
Technical errors (database waking up, connection pool, SQL) are never shown to people. They see a calm notice, and the apps retry quietly up to twice when the database is waking. Details go to the server log.

### Customer app
Profile page (name, phone, change password), four playable games (Ludo with a full board, 2048 with sliding tiles, Sudoku with notes and hints, Snake), a book-style menu, and a liquid page-transition between screens.
