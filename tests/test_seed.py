from app.mappings import LIVE_DRINKS, STAGING_DRINKS
from app.models import DrinkMapping
from app.seed import seed_mappings


def test_seed_loads_twelve_mappings(db):
    added = seed_mappings(db, production=False)
    assert added == 12
    assert db.query(DrinkMapping).count() == 12
    smash = db.query(DrinkMapping).filter(DrinkMapping.toast_name == "Smash Bandicoot").one()
    assert smash.makr_shakr_recipe_id == STAGING_DRINKS[0]["makr_shakr_recipe_id"]


def test_seed_is_idempotent(db):
    seed_mappings(db, production=False)
    assert seed_mappings(db, production=False) == 0
    assert db.query(DrinkMapping).count() == 12


def test_seed_updates_to_live_ids(db):
    seed_mappings(db, production=False)
    row = db.query(DrinkMapping).filter(DrinkMapping.toast_name == "Smash Bandicoot").one()
    assert seed_mappings(db, production=True) == len(LIVE_DRINKS) - len(STAGING_DRINKS)
    db.refresh(row)
    assert row.makr_shakr_recipe_id == LIVE_DRINKS[0]["makr_shakr_recipe_id"]
    assert db.query(DrinkMapping).count() == len(LIVE_DRINKS)
