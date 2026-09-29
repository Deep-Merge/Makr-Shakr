from app.config import Settings
from app.models import RobotRequest
from app.services.processor import process_order


class FakeMakr:
    def __init__(self, fail: bool = False) -> None:
        self.calls: list[tuple[str, str]] = []
        self.fail = fail

    def create_drink(self, recipe_id: str, order_name: str) -> dict:
        self.calls.append((recipe_id, order_name))
        if self.fail:
            raise RuntimeError("staging 500")
        return {"id": f"ms-{len(self.calls)}", "status": "open"}


def _order(qty: int = 1, payment: str = "PAID") -> dict:
    return {
        "guid": "order-abc",
        "voided": False,
        "checks": [
            {
                "guid": "check-1",
                "voided": False,
                "paymentStatus": payment,
                "selections": [
                    {
                        "guid": "sel-1",
                        "voided": False,
                        "quantity": qty,
                        "displayName": "Smash Bandicoot",
                        "item": {"guid": "0c2ef898-e812-474d-a6e6-30bdeb58d4d4"},
                    },
                    {
                        "guid": "sel-2",
                        "voided": False,
                        "quantity": 1,
                        "displayName": "Burger",
                        "item": {"guid": "not-mapped"},
                    },
                ],
            }
        ],
    }


def test_maps_and_dispatches_quantity(mapped_db):
    makr = FakeMakr()
    settings = Settings(dispatch_enabled=True, allow_production_dispatch=False)
    rows = process_order(mapped_db, settings, makr, _order(qty=2))
    sent = [r for r in rows if r.status == "SENT"]
    unmapped = [r for r in rows if r.status == "UNMAPPED"]
    assert len(sent) == 2
    assert len(unmapped) == 1
    assert len(makr.calls) == 2


def test_idempotent_second_pass(mapped_db):
    makr = FakeMakr()
    settings = Settings(dispatch_enabled=True)
    process_order(mapped_db, settings, makr, _order(qty=1))
    process_order(mapped_db, settings, makr, _order(qty=1))
    assert len(makr.calls) == 1
    assert mapped_db.query(RobotRequest).count() == 2


def test_dispatch_disabled_skips(mapped_db):
    makr = FakeMakr()
    settings = Settings(dispatch_enabled=False)
    rows = process_order(mapped_db, settings, makr, _order(qty=1))
    assert makr.calls == []
    smash = [r for r in rows if r.toast_item_guid.startswith("0c2ef898")]
    assert smash[0].status == "SKIPPED"


def test_failed_dispatch_can_retry(mapped_db):
    settings = Settings(dispatch_enabled=True)
    failing = FakeMakr(fail=True)
    process_order(mapped_db, settings, failing, _order(qty=1))
    failed = mapped_db.query(RobotRequest).filter(RobotRequest.status == "FAILED").one()
    assert failed.attempt_count == 1

    ok = FakeMakr()
    process_order(mapped_db, settings, ok, _order(qty=1))
    mapped_db.refresh(failed)
    assert failed.status == "SENT"
    assert failed.attempt_count == 2
    assert len(ok.calls) == 1
