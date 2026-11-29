from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.api.dashboard import business_date, drink_slug
from app.database import SessionLocal, reset_db
from app.main import app
from app.models import RobotRequest
from app.seed import seed_mappings


def _seed() -> None:
    reset_db()
    db = SessionLocal()
    try:
        seed_mappings(db, production=True)
        db.add_all([
            RobotRequest(
                toast_order_guid="order-1", selection_guid="sel-1", unit_index=1,
                toast_item_guid="0c2ef898-e812-474d-a6e6-30bdeb58d4d4", toast_item_name="Smash Bandicoot",
                makr_shakr_recipe_id="699e266928b5565aa7e1978c", order_name="Smash Bandicoot · Toast order-1 · 1",
                status="SENT", makr_shakr_drink_id="abc123", attempt_count=1,
            ),
            RobotRequest(
                toast_order_guid="order-2", selection_guid="sel-2", unit_index=1,
                toast_item_guid="cherry-guid", toast_item_name="Cherry Moscow Mule",
                order_name="Cherry Moscow Mule · Toast order-2 · 1", status="UNMAPPED",
                error_message="No enabled mapping for Toast item GUID",
            ),
        ])
        db.commit()
    finally:
        db.close()


def test_business_date_rolls_over_at_4am_pacific():
    # 2026-11-29 10:30 UTC = 02:30 PST on the 29th → still business date 28th
    assert business_date(datetime(2026, 11, 29, 10, 30, tzinfo=timezone.utc)) == "2026-11-28"
    # 12:30 UTC = 04:30 PST → new business date
    assert business_date(datetime(2026, 11, 29, 12, 30, tzinfo=timezone.utc)) == "2026-11-29"


def test_drink_slug_matches_dashboard_ids():
    assert drink_slug("LVLUP Smash Bandicoot") == "lvlup-smash-bandicoot"
    assert drink_slug("The Vader") == "the-vader"


def test_requests_and_mappings_follow_contract():
    _seed()
    with TestClient(app) as client:
        reqs = client.get("/api/v1/requests").json()
        assert {r["status"] for r in reqs} == {"SENT", "UNMAPPED"}
        sent = next(r for r in reqs if r["status"] == "SENT")
        assert sent["drinkId"] == "smash-bandicoot"
        assert sent["makrDrinkId"] == "abc123"
        assert sent["events"][0]["status"] == "RECEIVED"
        assert client.get("/api/v1/requests", params={"statuses": "UNMAPPED"}).json()[0]["toastItemName"] == "Cherry Moscow Mule"

        maps = client.get("/api/v1/mappings").json()
        smash = next(m for m in maps if m["toastName"] == "Smash Bandicoot")
        assert smash["status"] == "active" and smash["ordersLast30d"] == 1
        unmapped = [m for m in maps if m["status"] == "unmapped"]
        assert [m["toastName"] for m in unmapped] == ["Cherry Moscow Mule"]


def test_planned_domains_return_501():
    with TestClient(app) as client:
        r = client.get("/api/v1/sales")
        assert r.status_code == 501
        assert "Not live yet" in r.json()["detail"]
