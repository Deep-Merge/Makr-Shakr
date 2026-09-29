from app.services.eligibility import extract_eligible_items


def _order(*, payment="PAID", voided=False, qty=1, extra_item=False):
    selections = [
        {
            "guid": "sel-smash",
            "voided": False,
            "quantity": qty,
            "displayName": "Smash Bandicoot",
            "item": {"guid": "0c2ef898-e812-474d-a6e6-30bdeb58d4d4"},
        }
    ]
    if extra_item:
        selections.append(
            {
                "guid": "sel-burger",
                "voided": False,
                "quantity": 1,
                "displayName": "Burger",
                "item": {"guid": "food-guid"},
            }
        )
    return {
        "guid": "order-1",
        "voided": voided,
        "checks": [
            {
                "guid": "check-1",
                "voided": False,
                "paymentStatus": payment,
                "selections": selections,
            }
        ],
    }


def test_paid_trigger_skips_unpaid():
    items = extract_eligible_items(_order(payment="OPEN"), trigger="paid")
    assert items == []


def test_paid_trigger_includes_paid_drink():
    items = extract_eligible_items(_order(payment="PAID"), trigger="paid")
    assert len(items) == 1
    assert items[0].item_guid == "0c2ef898-e812-474d-a6e6-30bdeb58d4d4"
    assert items[0].quantity == 1


def test_quantity_preserved():
    items = extract_eligible_items(_order(payment="PAID", qty=3), trigger="paid")
    assert items[0].quantity == 3


def test_sent_trigger_includes_unpaid():
    items = extract_eligible_items(_order(payment="OPEN"), trigger="sent")
    assert len(items) == 1


def test_voided_order_ignored():
    items = extract_eligible_items(_order(payment="PAID", voided=True), trigger="paid")
    assert items == []


def test_food_item_still_extracted_filter_is_mapping():
    items = extract_eligible_items(_order(payment="PAID", extra_item=True), trigger="paid")
    assert {i.item_guid for i in items} == {
        "0c2ef898-e812-474d-a6e6-30bdeb58d4d4",
        "food-guid",
    }
