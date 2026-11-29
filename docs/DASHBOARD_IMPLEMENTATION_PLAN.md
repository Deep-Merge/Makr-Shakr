# InsertCoin Console — Implementation Plan

**Project:** Owner dashboard for the Toast × Makr Shakr integration at InsertCoin Olympia
**Status (2026-11-28):** Full dashboard built on seed data; health, mappings and robot requests already have live endpoints
**Principle:** Every number on screen is either *live* or visibly marked *Sample*. Nothing guessed is ever shown as real.

---

## 1. Goals

| # | Goal | Measured by |
|---|---|---|
| G1 | Daniel can see, in one screen, what is selling and whether Toast → robot is healthy | Overview loads in < 2 s and shows every metric with a Live badge |
| G2 | Problems are caught before guests notice | Alert within 3 min of heartbeat loss, robot fault or uncertain dispatch |
| G3 | Menu changes without a developer | A new Toast cocktail can be mapped, confirmed and live in < 2 min, audited |
| G4 | No double pours, no lost drinks | 0 duplicate `drink/create` per Toast unit; every failure visible with a safe action |
| G5 | Ready for a second location | Every table keyed by location; switcher already in the UI |

---

## 2. What exists today

### Integration service (`app/`, runs on the restaurant mini PC)
- Polls Toast `ordersBulk` every 30 s, maps 23 drinks (Toast item GUID → Makr Shakr recipe ID), sends `POST /drink/create`.
- SQLite `robot_requests` with one row per drink unit; `UNIQUE(order, selection, unit)` stops duplicates on re-poll.
- **New:** `/api/v1` dashboard API (`app/api/dashboard.py`): `health`, `mappings` and `requests` are live. Every other area returns `501 Not live yet`.
- **New:** the poller records the last 60 poll cycles (heartbeat strip).
- **New:** serves the built dashboard at `http://127.0.0.1:18080/dashboard/`.

### Dashboard (`dashboard/`, React + Vite + TypeScript + Tailwind + Recharts)

| Page | Route | What it does |
|---|---|---|
| Overview | `/` | KPIs vs. the same time last week, robot status with "now mixing", system health, hourly sales, top cocktails, categories, live queue, items needing attention |
| Live Orders | `/orders` | Every drink unit, filters, search, CSV export, detail timeline, safe Retry / Confirm / Cancel |
| Cocktail Menu | `/menu` | 23 robot drinks with photos, ingredients, ABV, 30-day performance, turn a drink off on the robot ("86") |
| Mapping Center | `/mappings` | Toast item → recipe, unmapped detection, confirmed assignment flow, audit trail |
| Analytics | `/analytics` | Trends, weekday × hour heatmap, drink performance, category mix, robot share, server leaderboard |
| Robot & Health | `/robot` | Bar status, queue board (Queued → Mixing → Delivering → Ready), throughput, subsystem panel, integration config |
| Alerts | `/alerts` | Open / acknowledged / resolved alerts, alert rules and channels, activity log |
| Reports | `/reports` | Printable daily / weekly / monthly report, CSV export, scheduled emails |
| Guest QR Menu | `/guest-menu` | Browse-only guest menu preview, QR code and table-tent (no ordering — Daniel's rule) |
| Settings | `/settings` | Venue, integration flags, users and roles, **data-source console**, demo controls |

### Seed data — built from the venue's real data
- **Real:** the 23 drinks with real Toast GUIDs and live Makr Shakr recipe IDs, the cocktail specs from `Signature Cocktails.md`, legacy duplicate recipes on the live bar, the actual unmapped drink (Cherry Moscow Mule), real bar status values (`ACCEPTING_DRINKS`, `FENCE_ERROR`), the `America/Los_Angeles` timezone and Toast's 4 AM business-day rollover.
- **Simulated:** 60 business days of orders. Arcade-bar demand curve with a Friday/Saturday peak, Thanksgiving dip, two-arm robot capacity, failure and retry rates, and a FENCE_ERROR outage 9 days ago. The same business date produces the same data on every run, and in-progress statuses follow the clock.
- **Samples:** prices, photos (Unsplash) and descriptions, until Daniel supplies the real ones or the Toast menu sync is live.

---

## 3. Architecture

```
            ┌──────────────── Restaurant mini PC (Windows) ────────────────┐
 Toast POS  │  Integration service (FastAPI, :18080)                       │  Makr Shakr
 ordersBulk ─┼─► poller ─► eligibility ─► mapping ─► dispatcher ───────────┼─► POST /drink/create
 menus/v2   │                 │                                            │   GET  /drink/{id}  (phase 1)
            │                 ▼                                            │   GET  /bar         (phase 1)
            │           SQLite (requests, mappings, orders*, alerts*)      │   GET  /recipes     (phase 2)
            │                 │                                            │
            │                 ▼                                            │
            │      /api/v1 (dashboard API)  +  /dashboard (static SPA)     │
            └─────────────────┬────────────────────────────────────────────┘
                              │ phase 4: outbound-only HTTPS sync
                              ▼
                    Cloud relay (API + Postgres) ─► owner web + PWA, guest QR menu
```

Rules that never change:
1. **Drink ordering stays local.** A dashboard or cloud outage must never stop a drink from reaching the robot.
2. **The mini PC never accepts inbound connections from the internet.** In phase 4 it pushes data out and pulls mapping changes in.
3. **The integration never guesses a recipe.** An unknown Toast item becomes `UNMAPPED` and is never sent.

---

## 4. How seed data becomes live data

Each data area ("domain") has its own switch (`dashboard/src/data/sources.ts`):

```
UI page ─► api.method() ─► METHOD_DOMAIN[method] ─► sourceOf(domain) ─► seedProvider | liveProvider
```

- **Build-time default:** `VITE_LIVE_DOMAINS=health,mappings,requests npm run build`
- **At runtime:** Settings › Data sources, one switch per domain. Stored in localStorage; the page reloads after a change.
- **Honesty:** each card shows a `Sample` or `Live` badge for its domain. A live domain whose endpoint isn't ready shows an error, never seed numbers.
- **Clock:** the "Saturday peak" demo clock only applies when every domain is seed. Once any domain is live, real time is forced.

Steps to switch a domain to live:
1. Implement its `/api/v1` endpoint so it returns the exact TypeScript shape in `dashboard/src/data/types.ts`.
2. Add a contract test in `tests/test_dashboard_api.py`.
3. Set `liveReady: true` in `sources.ts`, then switch it on in Settings and compare the numbers with Toast / Makr Shakr for one service night.
4. Add the domain to `VITE_LIVE_DOMAINS` for the production build.

### Domain matrix

| Domain | Pages | Live source | Upstream | Needs from Daniel | Phase | Today |
|---|---|---|---|---|---|---|
| `health` | Overview, Robot | `GET /api/v1/health` | Poll beats, Makr `GET /bar` | — | — | **Live-ready** |
| `mappings` | Mapping Center | `GET /api/v1/mappings` | `drink_mappings`, unmapped requests | — | 3 (editing) | **Live-ready** (read-only) |
| `requests` | Live Orders, Overview | `GET /api/v1/requests` | `robot_requests` | — | 1 (full statuses) | **Live-ready** (SENT/FAILED/UNMAPPED) |
| `robot` | Robot, Overview hero | `GET /api/v1/robot` | Makr `GET /bar`, `/drink`, `/drink/delivered` | — | 1 | Sample |
| `sales` | Overview, Analytics, Reports | `GET /api/v1/sales` | Toast `ordersBulk` totals, prices, guests, server | Revenue scope (cocktails or whole venue) | 2 | Sample |
| `catalog` | Menu, Guest menu | `GET /api/v1/catalog` | Toast `menus/v2`, Makr `GET /recipes` | 23 drink photos, descriptions | 2 | Sample |
| `alerts` | Alerts, header bell | `GET /api/v1/alerts` | Alert engine | Phone/email, what is urgent | 3 | Sample |
| `audit` | Mapping Center, Alerts | `GET /api/v1/audit` | Audit table | — | 3 | Sample |
| `users` | Settings | `GET /api/v1/users` | Auth | Staff list, roles | 3 | Sample |
| `venue` | Settings | `GET /api/v1/venue` | Config | Opening hours, day cutoff | 3 | Sample |

---

## 5. API contract (`/api/v1`)

| Method | Path | Returns (`types.ts`) | Phase |
|---|---|---|---|
| GET | `/health` | `HealthSnapshot` | **done** |
| GET | `/mappings` | `MappingRow[]` | **done** |
| GET | `/requests?from&to&statuses&drinkId&search&limit` | `RobotRequest[]` | **done** |
| POST | `/requests/{id}/retry` · `/confirm` · `/cancel` | `true` | 0 / 1 |
| GET | `/robot` | `RobotSnapshot` | 1 |
| GET | `/sales?from&to` (business dates) | `{orders: SalesOrder[], requests: RobotRequest[]}` | 2 |
| GET | `/catalog` · PATCH `/catalog/{id}` | `Drink[]` | 2 |
| GET | `/recipes` · `/toast/menu` | `MakrRecipe[]` · `ToastMenuItem[]` | 2 |
| PATCH | `/mappings/{toastItemGuid}` | `true` | 3 |
| GET | `/alerts` · `/alerts/rules`; POST `/alerts/{id}/ack` · `/resolve`; PUT `/alerts/rules/{id}` | `Alert[]`, `AlertRule[]` | 3 |
| GET | `/audit` · `/users` · `/venue` | `AuditEvent[]`, `User[]`, `Venue` | 3 |

All times are ISO-8601 UTC. Business dates are `YYYY-MM-DD` in venue time with a 4 AM rollover (`business_date()` in `app/api/dashboard.py` mirrors `businessDateOf()` in `lib/time.ts`; both are tested).

---

## 6. Metric definitions (one source of truth: `dashboard/src/lib/analytics.ts`)

| Metric | Definition |
|---|---|
| Robot drinks | Units in `SENT / PRODUCING / DELIVERING / READY / DELIVERED` (accepted by Makr Shakr, not cancelled) |
| Cocktail revenue | Sum of the Toast selection price for those units (after item discounts, before tax) |
| Venue sales | Σ Toast check subtotal − discounts, all items, for the business date |
| Order → delivery | `deliveredAt − dispatchedAt`, including time in the queue. Labelled "incl. queue", never "prep time" |
| Peak hour | The venue-local hour with the most robot drinks |
| Success rate | Counted ÷ attempted (excludes UNMAPPED and RECEIVED) |
| "vs last week" | Same weekday last week, **cut at the same point in the business day** (fair live comparison) |
| Guests | Toast `numberOfGuests` as entered by staff. Never labelled "unique customers" |

---

## 7. Phases

Total: about **12–14 weeks** after access and decisions are confirmed. Phases 0–1 are the priority, because Retry and Cancel buttons are only safe once they're done.

### Phase 0 — Safe dispatch (week 1) · *prerequisite for every action button*
- Timeouts and 5xx responses become `UNCERTAIN`, not `FAILED`. They are never retried automatically.
- Before any retry, look up `orderName` in Makr `GET /drink` and `/drink/delivered`. If found, mark it SENT instead of sending again.
- Commit after every `create_drink` (today it commits once per order).
- `SKIPPED` is final; cap automatic retries at 3 and only within 10 minutes of the order.
- Endpoints: `POST /requests/{id}/retry` and `/confirm`.
- **Accept:** a fault-injection test (timeout after the drink is created) produces 0 duplicates; pytest passes.

### Phase 1 — Robot tracking (weeks 2–3) → domains `robot`, full `requests`
- Every 5 s, poll `GET /drink/{id}` for each in-flight drink. Store producing, delivering, ready and delivered timestamps (new columns plus a `request_events` table).
- Poll `GET /bar` every 15 s (status, `liveCheck`, `version`). Record what `roboticSystem` contains, then decide whether the subsystem panel shows real data or is removed.
- Void handling: a voided Toast selection still `open` on the robot → `DELETE /drink/{id}` → `CANCELLED`.
- **Accept:** over one service night, every drink shows the full timeline, and the queue matches the Makr Shakr console.

### Phase 2 — Sales & catalog (weeks 4–6) → domains `sales`, `catalog`
- Store order totals from the `ordersBulk` payload we already pull: checks, prices, discounts, guests, server GUID, dining option. Nothing new from Toast is needed (`orders:read` is granted).
- Backfill the last 60 business days with `ordersBulk?businessDate=` (respect Toast rate limits) so comparisons work from day one.
- Sync the Toast menu daily (`menus/v2`: names, groups, prices) and Makr Shakr `GET /recipes` (ingredients, quantities, `alcoholPerc` → ABV).
- Owner content: photos and descriptions uploaded in the Menu page, stored on the mini PC.
- Optional Toast scopes to request: `labor:read` (server names) and `stock:read` (sold-out sync).
- **Accept:** a day's dashboard revenue matches the Toast sales summary within $1.

### Phase 3 — Operations (weeks 7–9) → domains `mappings` (edit), `alerts`, `audit`, `users`, `venue`
- Mappings stored in the database (the startup loader only seeds; it never overwrites). `PATCH /mappings`, requiring a confirmation step.
- Alert engine with the rules in `seed/provider.ts`: heartbeat lost, robot not accepting, uncertain dispatch, repeated failures, unmapped drink, long queue, Toast authentication failure, daily summary. Sent by email (SMTP/SendGrid) and SMS (Twilio).
- Authentication: email magic link or passkey. Roles owner / manager / bar, following the permission matrix in Settings. Every write is recorded in the audit log.
- **Accept:** a new Toast drink is mapped by Daniel without a developer; unplugging the network sends an SMS within 3 minutes.

### Phase 4 — Remote access, mobile, guest menu (weeks 10–12)
- Cloud relay: the mini PC sends events out through a local outbox table (buffered when offline). Hosted API + Postgres; the same `/api/v1` contract, so the dashboard is unchanged.
- Owner mobile: the dashboard as a PWA (installable, push notifications for alerts). No app store.
- Guest QR menu: a public, read-only page (`menu.insertcoin.bar`). Browse only — no cart, no ordering.
- **Accept:** Daniel sees live data from his phone off-site; pulling the internet cable does not stop a drink being poured.

### Phase 5 — Polish, pilot, handover (weeks 13–14)
- Two weeks of shadow running, load test at Saturday-peak volume, staff training, runbook, handover document.

### Phase 6 — Multi-location (separate, 4–6 weeks)
- Add `location_id` and `bar_id` to every table (the contract already has `venue.id`). Make the location switcher live, and add a combined owner view.

---

## 8. Needed from Daniel (checklist)

| Item | Unblocks |
|---|---|
| Revenue scope: cocktails only or whole venue | Phase 2 |
| Business-day cutoff (default 4 AM) and opening hours | Phase 2 / 3 |
| One photo and a one-line description per robot drink (23) | Catalog, Guest menu |
| Correct Toast button name for Cherry Moscow Mule | Mapping |
| Alert contacts (phone/email) and what counts as urgent | Phase 3 |
| Staff list and roles | Phase 3 |
| Should drinks voided while still queued be cancelled on the robot automatically? | Phase 1 |
| Domain for the guest menu (e.g. `menu.insertcoin.bar`) | Phase 4 |

---

## 9. Security & privacy
- Secrets stay in `.env` on the mini PC; nothing secret is ever sent to the browser. Rotate the Toast client secret (it exists in plain text in old chat notes).
- Until phase 3 authentication ships, bind the service to `127.0.0.1` (currently `0.0.0.0`). After that, require login for every `/api/v1` write.
- No guest personal data is stored. Toast customer fields are not read.
- Backups: copy the SQLite file nightly to a second location; keep 30 days.

## 10. Build & deploy
```powershell
cd dashboard; npm ci; $env:VITE_LIVE_DOMAINS="health,mappings,requests"; npm run build
cd ..; powershell -ExecutionPolicy Bypass -File onsite\pack.ps1 -WithEnv   # includes dashboard\dist
```
Open `http://127.0.0.1:18080/dashboard/` on the mini PC. Development: `npm run dev` (proxies `/api` to `:8080`).

## 11. Risks

| Risk | Mitigation |
|---|---|
| Retry from the dashboard pours a duplicate | Phase 0 lands before any button reaches live data; confirmation copy tells staff to check the queue first |
| `roboticSystem` exposes nothing useful | The panel is already labelled unconfirmed; drop it rather than fake it |
| Toast rate limits during backfill | Backfill in hourly slices at night; resume from a checkpoint |
| Mini PC offline / rebooted | Lookback window, heartbeat alert, autostart task; phase 4 outbox |
| Seed numbers mistaken for real ones | Sample/Live badges on every card; demo clock label; seed is never mixed with live data in one panel |

## 12. Testing
- Backend: pytest contract tests per endpoint, a business-date rollover test, and fault-injection for dispatch.
- Frontend: `npm run build` (strict TypeScript); manual Saturday-peak demo on seed data; side-by-side check against Toast and the Makr Shakr console on the first live night of each domain.

## 13. Credits
Drink photos: Unsplash (Unsplash License), samples until owner photos are supplied. Robot image: InsertCoin concept art (`_docs/2026.11.28`).
