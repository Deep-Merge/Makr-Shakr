"""A wrong PC clock must not change which orders are asked for (Dec 2026 outage: PC 4 days behind)."""

from datetime import datetime, timedelta, timezone
from email.utils import format_datetime

from app.clients.toast import ToastClient
from app.config import Settings

TOAST_NOW = datetime(2026, 12, 4, 21, 30, tzinfo=timezone.utc)


class _Resp:
    def __init__(self, payload, date: datetime | None = TOAST_NOW) -> None:
        self._payload = payload
        self.status_code = 200
        self.headers = {"date": format_datetime(date, usegmt=True)} if date else {}

    def json(self):
        return self._payload

    def raise_for_status(self) -> None:
        return None


class _Http:
    def __init__(self, date: datetime | None = TOAST_NOW) -> None:
        self.date = date
        self.params: list[dict] = []

    def post(self, url, json=None):  # noqa: A002
        return _Resp({"token": {"accessToken": "tok", "expiresIn": 3600}}, self.date)

    def get(self, url, headers=None, params=None):
        self.params.append(params)
        return _Resp([], self.date)

    def close(self) -> None:
        return None


def _window(http: _Http) -> tuple[datetime, datetime]:
    p = http.params[0]
    parse = lambda s: datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.000Z").replace(tzinfo=timezone.utc)  # noqa: E731
    return parse(p["startDate"]), parse(p["endDate"])


def test_window_uses_toast_time_even_when_pc_clock_is_days_off(caplog) -> None:
    http = _Http()
    client = ToastClient(Settings(), client=http)  # type: ignore[arg-type]
    client.fetch_orders(60)
    start, end = _window(http)
    # The window ends at Toast's "now" (within a few seconds), whatever this machine's clock says.
    assert abs((end - TOAST_NOW).total_seconds()) < 5
    assert end - start == timedelta(minutes=60)
    off = abs((TOAST_NOW - datetime.now(timezone.utc)).total_seconds()) > 120
    assert ("CLOCK IS WRONG" in caplog.text) == off


def test_clock_warning_names_the_fix(caplog) -> None:
    http = _Http(date=datetime.now(timezone.utc) + timedelta(days=4, hours=2))
    client = ToastClient(Settings(), client=http)  # type: ignore[arg-type]
    client.fetch_orders(60)
    assert "4.1 days behind Toast" in caplog.text
    assert "Set time automatically" in caplog.text
    assert client.health()["pcClock"].startswith("WRONG")


def test_correct_clock_is_quiet_and_reported_ok(caplog) -> None:
    http = _Http(date=datetime.now(timezone.utc))
    client = ToastClient(Settings(), client=http)  # type: ignore[arg-type]
    client.fetch_orders(60)
    assert "CLOCK IS WRONG" not in caplog.text
    assert client.health()["pcClock"] == "ok"


def test_missing_date_header_falls_back_to_pc_clock() -> None:
    http = _Http(date=None)
    client = ToastClient(Settings(), client=http)  # type: ignore[arg-type]
    client.fetch_orders(60)
    _, end = _window(http)
    assert abs((end - datetime.now(timezone.utc)).total_seconds()) < 5
    assert client.clock_offset_seconds is None
