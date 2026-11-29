"""Dashboard API (/api/v1).

Shapes match dashboard/src/data/types.ts exactly, so a dashboard domain can be
switched from seed to live without UI changes. Domains whose data does not
exist yet answer 501; see docs/DASHBOARD_IMPLEMENTATION_PLAN.md for the phase
that delivers each one.
"""

from __future__ import annotations

import re
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import __version__
from app.clients.makrshakr import MakrShakrClient
from app.config import get_settings
from app.database import get_db
from app.models import DrinkMapping, RobotRequest

router = APIRouter(prefix="/api/v1", tags=["dashboard"])

VENUE_TZ = ZoneInfo("America/Los_Angeles")
BUSINESS_DAY_START_HOUR = 4
TOAST_MENU_GROUP = "Cocktails (21+) (No Refunds)"
_STARTED = datetime.now(timezone.utc)


def _iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:  # SQLite func.now() stores naive UTC
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def _parse_iso(value: str) -> datetime:
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return dt.astimezone(timezone.utc).replace(tzinfo=None)  # compare with naive-UTC columns


def business_date(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    local = dt.astimezone(VENUE_TZ) - timedelta(hours=BUSINESS_DAY_START_HOUR)
    return local.date().isoformat()


def drink_slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


# ─── Health ─────────────────────────────────────────────────────────────────

_makr_cache: dict[str, Any] = {"at": 0.0, "value": None}
_makr_lock = threading.Lock()
MAKR_CACHE_SECONDS = 30


def _makr_health() -> dict[str, Any]:
    """GET /bar at most every 30 s, however often dashboards poll."""
    with _makr_lock:
        if _makr_cache["value"] is not None and time.monotonic() - _makr_cache["at"] < MAKR_CACHE_SECONDS:
            return _makr_cache["value"]
        client = MakrShakrClient(get_settings())
        started = time.monotonic()
        try:
            result = client.health()
        finally:
            client.close()
        result["latencyMs"] = int((time.monotonic() - started) * 1000)
        result["checkedAt"] = _iso(datetime.now(timezone.utc))
        _makr_cache.update(at=time.monotonic(), value=result)
        return result


@router.get("/health")
def health() -> dict[str, Any]:
    from app import runtime

    settings = get_settings()
    poller = runtime.poller
    beats = list(poller.beats) if poller else []
    last = beats[-1] if beats else None
    now = datetime.now(timezone.utc)
    stale_after = timedelta(seconds=settings.poll_interval_seconds * 3 + 30)

    if not settings.poller_enabled:
        integ_state, integ_detail = "degraded", "Poller disabled (POLLER_ENABLED=false)"
    elif last is None:
        integ_state, integ_detail = "unknown", "Waiting for first poll"
    elif now - last.at > stale_after:
        integ_state, integ_detail = "down", f"No poll for {int((now - last.at).total_seconds())}s"
    else:
        integ_state, integ_detail = "ok", f"Polling every {settings.poll_interval_seconds}s"

    if last is None:
        toast_state, toast_detail = "unknown", "No poll yet"
    elif last.ok:
        toast_state, toast_detail = "ok", f"{last.orders} orders in {settings.poll_lookback_minutes}-min lookback"
    else:
        toast_state, toast_detail = "down", (last.error or "Poll failed")[:160]

    makr = _makr_health()
    makr_ok = makr.get("status") == "ok"
    bar_status = str(makr.get("barStatus") or "")
    robot_state = "ok" if bar_status == "ACCEPTING_DRINKS" else ("unknown" if not makr_ok else "down")

    return {
        "checks": [
            {"key": "toast", "label": "Toast POS", "state": toast_state, "detail": toast_detail,
             "checkedAt": _iso(last.at if last else now), "latencyMs": last.latency_ms if last else None},
            {"key": "integration", "label": "Integration service", "state": integ_state, "detail": integ_detail,
             "checkedAt": _iso(now), "latencyMs": None},
            {"key": "makr", "label": "Makr Shakr API", "state": "ok" if makr_ok else "down",
             "detail": f"{settings.makr_shakr_base_url} reachable" if makr_ok else str(makr.get("detail", ""))[:160],
             "checkedAt": makr.get("checkedAt"), "latencyMs": makr.get("latencyMs")},
            {"key": "robot", "label": "Robot bar", "state": robot_state, "detail": bar_status or "Unknown",
             "checkedAt": makr.get("checkedAt"), "latencyMs": None},
        ],
        "config": {
            "env": settings.app_env,
            "version": __version__,
            "trigger": settings.order_trigger,
            "dispatchEnabled": settings.dispatch_enabled,
            "productionArmed": settings.allow_production_dispatch,
            "pollerEnabled": settings.poller_enabled,
            "pollIntervalSec": settings.poll_interval_seconds,
            "lookbackMin": settings.poll_lookback_minutes,
            "makrHost": settings.makr_shakr_base_url,
            "lastPollAt": _iso(last.at) if last else None,
            "lastPollOrders": last.orders if last else 0,
            "uptimeSec": int((now - (poller.started_at if poller else _STARTED)).total_seconds()),
        },
        "heartbeats": [{"at": _iso(b.at), "ok": b.ok, "latencyMs": b.latency_ms} for b in beats],
    }


# ─── Mappings ───────────────────────────────────────────────────────────────


@router.get("/mappings")
def mappings(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    since = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=30)
    stats = {
        guid: (count, last)
        for guid, count, last in db.query(
            RobotRequest.toast_item_guid, func.count(RobotRequest.id), func.max(RobotRequest.created_at)
        )
        .filter(RobotRequest.created_at >= since)
        .group_by(RobotRequest.toast_item_guid)
        .all()
    }
    rows: list[dict[str, Any]] = []
    known: set[str] = set()
    for m in db.query(DrinkMapping).order_by(DrinkMapping.toast_name).all():
        known.add(m.toast_item_guid)
        count, last = stats.get(m.toast_item_guid, (0, None))
        rows.append({
            "toastItemGuid": m.toast_item_guid, "toastName": m.toast_name, "menuGroup": TOAST_MENU_GROUP,
            "recipeId": m.makr_shakr_recipe_id, "recipeName": m.makr_shakr_name,
            "status": "active" if m.enabled else "disabled", "drinkId": drink_slug(m.toast_name),
            "firstSeenAt": _iso(m.created_at), "lastOrderedAt": _iso(last), "ordersLast30d": count,
            "updatedAt": _iso(m.updated_at), "updatedBy": "seed",
        })
    # Toast items the robot was asked for but has no mapping: what the Mapping Center must surface.
    unmapped = (
        db.query(RobotRequest.toast_item_guid, func.max(RobotRequest.toast_item_name), func.min(RobotRequest.created_at))
        .filter(RobotRequest.status == "UNMAPPED")
        .group_by(RobotRequest.toast_item_guid)
        .all()
    )
    for guid, name, first in unmapped:
        if guid in known:
            continue
        count, last = stats.get(guid, (0, None))
        rows.append({
            "toastItemGuid": guid, "toastName": name, "menuGroup": "Toast", "recipeId": None, "recipeName": None,
            "status": "unmapped", "drinkId": None, "firstSeenAt": _iso(first), "lastOrderedAt": _iso(last),
            "ordersLast30d": count, "updatedAt": _iso(first), "updatedBy": "auto-detect",
        })
    return rows


# ─── Robot requests ─────────────────────────────────────────────────────────


def _request_out(r: RobotRequest) -> dict[str, Any]:
    events = [{"at": _iso(r.created_at), "status": "RECEIVED", "note": "Seen in Toast ordersBulk"}]
    if r.status != "RECEIVED":
        events.append({"at": _iso(r.updated_at), "status": r.status, "note": r.error_message})
    sent = r.status == "SENT"
    return {
        "id": r.id,
        "toastOrderGuid": r.toast_order_guid,
        "toastCheckNumber": 0,  # not stored yet — phase 2 (sales capture)
        "selectionGuid": r.selection_guid,
        "unitIndex": r.unit_index,
        "drinkId": drink_slug(r.toast_item_name) if r.makr_shakr_recipe_id else None,
        "toastItemGuid": r.toast_item_guid,
        "toastItemName": r.toast_item_name,
        "recipeId": r.makr_shakr_recipe_id,
        "orderName": r.order_name,
        "status": r.status,
        "makrDrinkId": r.makr_shakr_drink_id,
        "attempts": r.attempt_count,
        "error": r.error_message,
        "price": 0,  # not stored yet — phase 2
        "server": "",
        "table": "",
        "businessDate": business_date(r.created_at),
        "receivedAt": _iso(r.created_at),
        "dispatchedAt": _iso(r.updated_at) if sent else None,
        "deliveredAt": None,  # needs Makr Shakr status tracking — phase 1
        "events": events,
    }


@router.get("/requests")
def requests(
    db: Session = Depends(get_db),
    from_: str | None = Query(default=None, alias="from"),
    to: str | None = None,
    statuses: str | None = None,
    drinkId: str | None = None,  # noqa: N803 — matches the TS contract
    search: str | None = None,
    limit: int = Query(default=500, ge=1, le=5000),
) -> list[dict[str, Any]]:
    q = db.query(RobotRequest)
    if from_:
        q = q.filter(RobotRequest.created_at >= _parse_iso(from_))
    if to:
        q = q.filter(RobotRequest.created_at < _parse_iso(to))
    if statuses:
        q = q.filter(RobotRequest.status.in_([s.strip() for s in statuses.split(",") if s.strip()]))
    if search:
        like = f"%{search}%"
        q = q.filter(
            RobotRequest.toast_item_name.ilike(like)
            | RobotRequest.toast_order_guid.ilike(like)
            | RobotRequest.order_name.ilike(like)
            | RobotRequest.makr_shakr_drink_id.ilike(like)
        )
    rows = [_request_out(r) for r in q.order_by(RobotRequest.id.desc()).limit(limit).all()]
    if drinkId:
        rows = [r for r in rows if r["drinkId"] == drinkId]
    return rows


# ─── Not live yet ───────────────────────────────────────────────────────────

_PLANNED = {
    "/venue": "Phase 3 — venue profile from Daniel",
    "/catalog": "Phase 2 — Toast menu + Makr Shakr recipes + owner photos",
    "/recipes": "Phase 2 — Makr Shakr GET /recipes sync",
    "/toast/menu": "Phase 2 — Toast menus/v2 sync",
    "/sales": "Phase 2 — Toast order totals capture",
    "/robot": "Phase 1 — Makr Shakr GET /bar + GET /drink tracking",
    "/alerts": "Phase 3 — alert engine",
    "/alerts/rules": "Phase 3 — alert engine",
    "/audit": "Phase 3 — audit log",
    "/users": "Phase 3 — authentication",
}


def _not_live(detail: str):
    def handler() -> None:
        raise HTTPException(status_code=501, detail=f"Not live yet: {detail}")

    return handler


for _path, _detail in _PLANNED.items():
    router.add_api_route(_path, _not_live(_detail), methods=["GET"], include_in_schema=False)
