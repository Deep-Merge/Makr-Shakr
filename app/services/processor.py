from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.clients.makrshakr import MakrShakrClient
from app.config import Settings
from app.models import DrinkMapping, RobotRequest
from app.services.eligibility import extract_eligible_items

logger = logging.getLogger(__name__)


def _mapping_for(db: Session, item_guid: str) -> DrinkMapping | None:
    return (
        db.query(DrinkMapping)
        .filter(DrinkMapping.toast_item_guid == item_guid, DrinkMapping.enabled.is_(True))
        .one_or_none()
    )


def _existing(db: Session, order_guid: str, selection_guid: str, unit_index: int) -> RobotRequest | None:
    return (
        db.query(RobotRequest)
        .filter(
            RobotRequest.toast_order_guid == order_guid,
            RobotRequest.selection_guid == selection_guid,
            RobotRequest.unit_index == unit_index,
        )
        .one_or_none()
    )


def process_order(
    db: Session,
    settings: Settings,
    makr: MakrShakrClient,
    order: dict[str, Any],
    now: datetime | None = None,
) -> list[RobotRequest]:
    """`now` is Toast's current time (ToastClient.now()); it decides whether a drink is too old to send."""
    now = now or datetime.now(timezone.utc)
    results: list[RobotRequest] = []
    items = extract_eligible_items(order, trigger=settings.order_trigger)
    order_guid = str(order.get("guid") or "")
    if not items:
        logger.debug("Order %s: no eligible items for trigger=%s", order_guid, settings.order_trigger)
        return results

    for item in items:
        mapping = _mapping_for(db, item.item_guid)
        for unit_index in range(1, item.quantity + 1):
            prior = _existing(db, item.order_guid, item.selection_guid, unit_index)
            if prior and prior.status in {"SENT", "DISPATCHING"}:
                results.append(prior)
                continue
            if prior and prior.status in {"SKIPPED", "UNMAPPED", "FAILED"}:
                row = prior
            else:
                row = RobotRequest(
                    toast_order_guid=item.order_guid,
                    selection_guid=item.selection_guid,
                    unit_index=unit_index,
                    toast_item_guid=item.item_guid,
                    toast_item_name=item.item_name,
                    order_name=f"{item.item_name} · Toast {item.order_guid[:8]} · {unit_index}",
                    status="RECEIVED",
                )
                db.add(row)
                db.flush()

            if mapping is None:
                if row.status != "UNMAPPED":
                    logger.info("Not a robot drink: %s (Toast item %s)", item.item_name, item.item_guid)
                row.status = "UNMAPPED"
                row.error_message = "No enabled mapping for Toast item GUID"
                results.append(row)
                continue

            age_min = (now - item.created_at).total_seconds() / 60 if item.created_at else 0.0
            if age_min > settings.max_drink_age_minutes:
                if row.status != "SKIPPED" or not (row.error_message or "").startswith("Too old"):
                    logger.warning(
                        "NOT sent, too old: %s · Toast %s was rung up %.0f min ago (limit %s min). "
                        "Make it by hand if the guest is still waiting.",
                        mapping.toast_name, item.order_guid[:8], age_min, settings.max_drink_age_minutes,
                    )
                row.status = "SKIPPED"
                row.error_message = f"Too old to send automatically: rung up {age_min:.0f} min ago"
                results.append(row)
                continue

            row.makr_shakr_recipe_id = mapping.makr_shakr_recipe_id
            row.toast_item_name = mapping.toast_name or item.item_name
            row.order_name = (
                f"{mapping.toast_name} · Toast {item.order_guid[:8]} · {unit_index}"
            )
            if not settings.dispatch_enabled:
                row.status = "SKIPPED"
                row.error_message = "DISPATCH_ENABLED=false"
                results.append(row)
                continue

            row.status = "DISPATCHING"
            row.attempt_count = (row.attempt_count or 0) + 1
            db.flush()
            try:
                created = makr.create_drink(mapping.makr_shakr_recipe_id, row.order_name)
                row.makr_shakr_drink_id = str(created.get("id") or "")
                row.status = "SENT"
                row.error_message = None
                logger.info(
                    "Sent to robot: %s · Toast %s · %s/%s (drink %s)",
                    mapping.toast_name, item.order_guid[:8], unit_index, item.quantity, row.makr_shakr_drink_id or "?",
                )
            except Exception as exc:  # noqa: BLE001
                row.status = "FAILED"
                row.error_message = str(exc)
                logger.exception(
                    "Dispatch failed order=%s selection=%s unit=%s",
                    item.order_guid,
                    item.selection_guid,
                    unit_index,
                )
            results.append(row)

    db.commit()
    return results
