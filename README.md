# Toast × Makr Shakr

Milestone 1 service for Insert Coin Olympia. Polls Toast, maps the 12 robot drinks, and dispatches to **Makr Shakr staging**. The live bar stays blocked until you arm it.

```
Toast order (sent by default — venue runs tabs)
  → eligible selections
  → Toast item GUID → Makr recipe ID
  → POST /drink/create
  → persist SENT / UNMAPPED / FAILED / SKIPPED
```

## Layout

```
app/                 FastAPI service
  api/               health, mappings, requests, poll
  clients/           Toast + Makr Shakr HTTP
  services/          eligibility, processor, poller
data/                local sqlite only (ignored)
  mappings live in app/mappings.py — adding a drink is a code change
tests/
_docs/               project notes (not the service)
_work/               API validation notes
```

## Setup

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Put Toast machine-client credentials and the **staging** Makr JWT in `.env`. Do not commit `.env`.

```bash
pytest
uvicorn app.main:app --reload --port 8080
```

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | Config snapshot, no secrets |
| GET | `/health/toast` | Login to Toast |
| GET | `/health/makrshakr` | `GET /bar` on the configured host |
| GET | `/mappings` | The 12 GUID → recipe rows |
| GET | `/requests` | Dispatch log |
| POST | `/jobs/poll` | Pull Toast now |

## Owner dashboard

`dashboard/` is the InsertCoin Console (React + Vite). It runs on realistic seed data today; each data area is switched to live data one at a time. See [docs/DASHBOARD_IMPLEMENTATION_PLAN.md](docs/DASHBOARD_IMPLEMENTATION_PLAN.md).

```bash
cd dashboard
npm install
npm run dev          # http://localhost:5173/dashboard/  (proxies /api to :8080)
npm run build        # then served by the service at /dashboard/
```

Live today: `GET /api/v1/health`, `/api/v1/mappings`, `/api/v1/requests`. Switch them on in Settings › Data sources.

## Safety

| Setting | Default | Meaning |
|---|---|---|
| `ORDER_TRIGGER` | `sent` | Fires when the ticket is sent. Switch to `paid` if they want payment first. |
| `DISPATCH_ENABLED` | `true` | `false` maps and logs only |
| `POLLER_ENABLED` | `true` | Background poller |
| `ALLOW_PRODUCTION_DISPATCH` | `false` | Blocks `ws-door.makrshakr.app` |
| `MAKR_SHAKR_BASE_URL` | `https://test-api.makrshakr.app` | Keep staging until a scheduled live test |

The Olympia robot will not move unless the URL is production **and** `ALLOW_PRODUCTION_DISPATCH=true`.

## On-site mini PC (Windows)

On your laptop:

```powershell
powershell -ExecutionPolicy Bypass -File onsite\pack.ps1 -WithEnv
```

Copy `_pack\InsertCoin-Integration` with AnyDesk. On the restaurant PC double-click `onsite\INSTALL.bat`. That one file does install, autostart, and health checks. First-day lookback is 10 minutes.
