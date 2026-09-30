from pathlib import Path

from app.models import DrinkMapping
from app.seed import seed_mappings

CSV = Path(__file__).resolve().parent.parent / "data" / "drink_mappings.csv"


def test_seed_loads_twelve_mappings(db):
    added = seed_mappings(db, CSV)
    assert added == 12
    assert db.query(DrinkMapping).count() == 12


def test_seed_is_idempotent(db):
    seed_mappings(db, CSV)
    assert seed_mappings(db, CSV) == 0
    assert db.query(DrinkMapping).count() == 12


def test_seed_updates_recipe_id(db):
    seed_mappings(db, CSV)
    row = db.query(DrinkMapping).filter(DrinkMapping.toast_name == "Smash Bandicoot").one()
    row.makr_shakr_recipe_id = "old-id"
    db.commit()
    live = Path(__file__).resolve().parent.parent / "data" / "drink_mappings.live.csv"
    assert seed_mappings(db, live) == 0
    db.refresh(row)
    assert row.makr_shakr_recipe_id == "699e266928b5565aa7e1978c"
