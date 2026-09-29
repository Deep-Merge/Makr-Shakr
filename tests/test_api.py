from fastapi.testclient import TestClient

from app.database import reset_db
from app.main import app
from app.seed import seed_mappings
from app.database import SessionLocal


def test_health_and_mappings():
    reset_db()
    db = SessionLocal()
    try:
        seed_mappings(db)
    finally:
        db.close()

    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        body = health.json()
        assert body["status"] == "ok"
        assert body["trigger"] == "sent"
        assert body["dispatchEnabled"] is True
        assert "test-api.makrshakr.app" in body["makrHost"]
        assert body["productionDispatchArmed"] is False

        mappings = client.get("/mappings")
        assert mappings.status_code == 200
        assert len(mappings.json()) == 12
        names = {row["toastName"] for row in mappings.json()}
        assert "Smash Bandicoot" in names
        assert "Master Sword" in names

        requests = client.get("/requests")
        assert requests.status_code == 200
        assert requests.json() == []
