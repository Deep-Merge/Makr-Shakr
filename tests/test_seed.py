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
