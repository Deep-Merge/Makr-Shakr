from datetime import datetime, timezone

from app.services.eligibility import parse_toast_time


def test_parses_toast_formats() -> None:
    want = datetime(2026, 12, 4, 20, 53, 26, 904000, tzinfo=timezone.utc)
    assert parse_toast_time("2026-12-04T20:53:26.904+0000") == want
    assert parse_toast_time("2026-12-04T20:53:26.904Z") == want
    assert parse_toast_time("2026-12-04T12:53:26.904-0800") == want
    assert parse_toast_time(None) is None and parse_toast_time("garbage") is None
