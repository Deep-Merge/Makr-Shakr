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

    existing = {row.toast_item_guid for row in db.query(DrinkMapping).all()}
    added = 0
    with csv_path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            guid = (row.get("toast_item_guid") or "").strip()
            recipe = (row.get("makr_shakr_recipe_id") or "").strip()
            if not guid or not recipe or guid in existing:
                continue
            db.add(
                DrinkMapping(
                    toast_name=(row.get("shortlist") or row.get("toast_name") or "").strip(),
                    toast_item_guid=guid,
                    makr_shakr_recipe_id=recipe,
                    makr_shakr_name=(row.get("makr_name") or row.get("makr_shakr_name") or "").strip(),
                    enabled=True,
                )
            )
            existing.add(guid)
            added += 1
    if added:
        db.commit()
        logger.info("Seeded %s drink mappings", added)
    return added
