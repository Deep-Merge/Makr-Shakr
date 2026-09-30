from __future__ import annotations

import csv
import logging
from pathlib import Path

from sqlalchemy.orm import Session

from app.models import DrinkMapping

logger = logging.getLogger(__name__)

DEFAULT_CSV = Path(__file__).resolve().parent.parent / "data" / "drink_mappings.csv"


def seed_mappings(db: Session, csv_path: Path = DEFAULT_CSV) -> int:
    if not csv_path.exists():
        logger.warning("Mapping CSV not found: %s", csv_path)
        return 0

    existing = {row.toast_item_guid: row for row in db.query(DrinkMapping).all()}
    added = 0
    updated = 0
    with csv_path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            guid = (row.get("toast_item_guid") or "").strip()
            recipe = (row.get("makr_shakr_recipe_id") or "").strip()
            if not guid or not recipe:
                continue
            name = (row.get("shortlist") or row.get("toast_name") or "").strip()
            makr_name = (row.get("makr_name") or row.get("makr_shakr_name") or "").strip()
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
                added += 1
                continue
            if prior.makr_shakr_recipe_id != recipe or prior.toast_name != name:
                prior.makr_shakr_recipe_id = recipe
                prior.toast_name = name or prior.toast_name
                prior.makr_shakr_name = makr_name or prior.makr_shakr_name
                prior.enabled = True
                updated += 1
    if added or updated:
        db.commit()
        logger.info("Seeded %s drink mappings, updated %s", added, updated)
    return added
