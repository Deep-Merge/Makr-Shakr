from __future__ import annotations

import logging

from sqlalchemy.orm import Session

from app.mappings import DrinkMap, drinks_for
from app.models import DrinkMapping

logger = logging.getLogger(__name__)


def seed_mappings(db: Session, *, production: bool = False) -> int:
    existing = {row.toast_item_guid: row for row in db.query(DrinkMapping).all()}
    added = 0
    updated = 0
    for row in drinks_for(production):
        added_one, updated_one = _upsert(db, existing, row)
        added += added_one
        updated += updated_one
    if added or updated:
        db.commit()
        logger.info("Seeded %s drink mappings, updated %s", added, updated)
    return added


def _upsert(db: Session, existing: dict[str, DrinkMapping], row: DrinkMap) -> tuple[int, int]:
    guid = row["toast_item_guid"]
    recipe = row["makr_shakr_recipe_id"]
    name = row["toast_name"]
    makr_name = row["makr_shakr_name"]
    prior = existing.get(guid)
    if prior is None:
        created = DrinkMapping(
            toast_name=name,
            toast_item_guid=guid,
            makr_shakr_recipe_id=recipe,
            makr_shakr_name=makr_name,
            enabled=True,
        )
        db.add(created)
        existing[guid] = created
        return 1, 0
    if prior.makr_shakr_recipe_id != recipe or prior.toast_name != name:
        prior.makr_shakr_recipe_id = recipe
        prior.toast_name = name
        prior.makr_shakr_name = makr_name
        prior.enabled = True
        return 0, 1
    return 0, 0
