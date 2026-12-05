"""Pure Toast-order rules — no I/O. Safe to unit-test."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

PAID_STATUSES = {"PAID", "CLOSED"}


@dataclass(frozen=True)
class EligibleItem:
    order_guid: str
    selection_guid: str
    item_guid: str
    item_name: str
    quantity: int
    check_guid: str
    payment_status: str
    created_at: datetime | None = None  # when the drink was rung up in Toast (UTC)


def parse_toast_time(value: Any) -> datetime | None:
    """Toast timestamps look like 2026-12-04T20:53:26.904+0000."""
    if not value or not isinstance(value, str):
        return None
    text = value.strip().replace("Z", "+00:00")
    if len(text) > 5 and text[-5] in "+-" and text[-3] != ":":
        text = text[:-2] + ":" + text[-2:]
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def _as_int(value: Any, default: int = 1) -> int:
    try:
        qty = int(value)
    except (TypeError, ValueError):
        return default
    return qty if qty > 0 else default


def check_is_ready(check: dict[str, Any], trigger: Literal["paid", "sent"]) -> bool:
    if check.get("voided") is True:
        return False
    if check.get("deleted") is True:
        return False
    status = str(check.get("paymentStatus") or "").upper()
    if trigger == "paid":
        return status in PAID_STATUSES
    return True


def extract_eligible_items(
    order: dict[str, Any],
    trigger: Literal["paid", "sent"] = "paid",
) -> list[EligibleItem]:
    if not order or order.get("voided") is True or order.get("deleted") is True:
        return []

    order_guid = str(order.get("guid") or "")
    if not order_guid:
        return []

    found: list[EligibleItem] = []
    for check in order.get("checks") or []:
        if not isinstance(check, dict):
            continue
        if not check_is_ready(check, trigger):
            continue
        check_guid = str(check.get("guid") or "")
        payment_status = str(check.get("paymentStatus") or "")
        for selection in check.get("selections") or []:
            if not isinstance(selection, dict):
                continue
            if selection.get("voided") is True or selection.get("deleted") is True:
                continue
            item = selection.get("item") if isinstance(selection.get("item"), dict) else {}
            item_guid = str(item.get("guid") or "")
            selection_guid = str(selection.get("guid") or "")
            if not item_guid or not selection_guid:
                continue
            name = str(
                selection.get("displayName")
                or item.get("name")
                or item.get("guid")
                or "Unknown"
            )
            found.append(
                EligibleItem(
                    order_guid=order_guid,
                    selection_guid=selection_guid,
                    item_guid=item_guid,
                    item_name=name,
                    quantity=_as_int(selection.get("quantity"), 1),
                    check_guid=check_guid,
                    payment_status=payment_status,
                    created_at=parse_toast_time(selection.get("createdDate")),
                )
            )
    return found
