from __future__ import annotations

import logging
import time
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)

# A PC clock this far from Toast's is reported loudly (the poll window itself always uses Toast time).
CLOCK_WARN_SECONDS = 120
# While the PC clock is wrong, repeat the warning at most this often.
CLOCK_WARN_EVERY_SECONDS = 600
# With nothing to report, log a heartbeat at most this often instead of every poll.
HEARTBEAT_EVERY_SECONDS = 300


def _fmt_offset(seconds: float) -> str:
    s = abs(seconds)
    if s < 120:
        text = f"{s:.0f} s"
    elif s < 2 * 3600:
        text = f"{s / 60:.0f} min"
    elif s < 2 * 86400:
        text = f"{s / 3600:.1f} h"
    else:
        text = f"{s / 86400:.1f} days"
    return f"{text} {'behind' if seconds > 0 else 'ahead of'} Toast"


class ToastClient:
    def __init__(self, settings: Settings, client: httpx.Client | None = None) -> None:
        self.settings = settings
        self._token: str | None = None
        self._token_expires: datetime | None = None
        self._http = client or httpx.Client(timeout=45.0)
        # Toast time minus this PC's time, from the HTTP Date header of Toast's replies.
        # The ordersBulk window is computed in Toast time, so a wrong PC clock cannot
        # make the poller ask for the wrong hour (the Dec 2026 "0 orders" outage).
        self.clock_offset_seconds: float | None = None
        self._clock_warned_at = 0.0
        self._clock_was_off = False
        self._heartbeat_at = 0.0

    def close(self) -> None:
        self._http.close()

    def login(self) -> str:
        response = self._http.post(
            f"{self.settings.toast_api_host}/authentication/v1/authentication/login",
            json={
                "clientId": self.settings.toast_client_id,
                "clientSecret": self.settings.toast_client_secret,
                "userAccessType": "TOAST_MACHINE_CLIENT",
            },
        )
        self._observe_clock(response)
        response.raise_for_status()
        payload = response.json()
        token = ((payload.get("token") or {}).get("accessToken")) or ""
        expires_in = int((payload.get("token") or {}).get("expiresIn") or 3600)
        if not token:
            raise RuntimeError("Toast login succeeded but returned no access token.")
        self._token = token
        # Token lifetime is measured on this PC's own clock, which is consistent with itself.
        self._token_expires = datetime.now(timezone.utc) + timedelta(seconds=max(expires_in - 60, 30))
        logger.info("Toast login ok")
        return token

    def _bearer(self) -> str:
        now = datetime.now(timezone.utc)
        if not self._token or not self._token_expires or now >= self._token_expires:
            self.login()
        assert self._token
        return self._token

    def _observe_clock(self, response: object) -> None:
        """Learn Toast's time from a reply's Date header and warn when this PC's clock is off."""
        headers = getattr(response, "headers", None)
        raw = headers.get("date") if headers is not None else None
        if not raw:
            return
        try:
            toast_now = parsedate_to_datetime(raw)
        except (TypeError, ValueError):
            return
        if toast_now.tzinfo is None:
            toast_now = toast_now.replace(tzinfo=timezone.utc)
        offset = (toast_now - datetime.now(timezone.utc)).total_seconds()
        self.clock_offset_seconds = offset
        off = abs(offset) > CLOCK_WARN_SECONDS
        mono = time.monotonic()
        if off and (not self._clock_was_off or mono - self._clock_warned_at >= CLOCK_WARN_EVERY_SECONDS):
            logger.warning(
                "THIS PC'S CLOCK IS WRONG: it is %s (PC %s UTC, Toast %s UTC). "
                "Using Toast time, so orders still flow. Fix it: Windows Settings > Time & language "
                "> Date & time > Set time automatically > Sync now.",
                _fmt_offset(offset),
                datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
                toast_now.strftime("%Y-%m-%d %H:%M"),
            )
            self._clock_warned_at = mono
        elif not off and self._clock_was_off:
            logger.info("PC clock is back in step with Toast (%s).", _fmt_offset(offset))
        self._clock_was_off = off

    def now(self) -> datetime:
        """Current time per Toast (falls back to this PC's clock before the first Toast reply)."""
        return datetime.now(timezone.utc) + timedelta(seconds=self.clock_offset_seconds or 0.0)

    def _drop_token(self) -> None:
        self._token = None
        self._token_expires = None

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._bearer()}",
            "Toast-Restaurant-External-ID": self.settings.toast_restaurant_guid,
        }

    def _get(self, url: str, params: dict) -> httpx.Response:
        response = self._http.get(url, headers=self._headers(), params=params)
        if response.status_code == 401:
            logger.info("Toast token rejected, logging in again")
            self._drop_token()
            response = self._http.get(url, headers=self._headers(), params=params)
        self._observe_clock(response)
        return response

    def health(self) -> dict:
        try:
            self.login()
        except Exception as exc:  # noqa: BLE001
            return {"status": "error", "detail": str(exc)}
        out: dict = {"status": "ok"}
        if self.clock_offset_seconds is not None:
            out["pcClockOffsetSeconds"] = round(self.clock_offset_seconds, 1)
            out["pcClock"] = "ok" if abs(self.clock_offset_seconds) <= CLOCK_WARN_SECONDS else "WRONG: " + _fmt_offset(self.clock_offset_seconds)
        return out

    def fetch_orders(self, lookback_minutes: int) -> list[dict]:
        self._bearer()  # make sure Toast has answered at least once, so the window is in Toast time
        end = self.now()
        start = end - timedelta(minutes=lookback_minutes)
        # ordersBulk matches orders *modified* in the window; at most one hour per call — walk in slices.
        orders: list[dict] = []
        seen: set[str] = set()
        cursor = start
        while cursor < end:
            slice_end = min(cursor + timedelta(minutes=60), end)
            page = 1
            while True:
                params = {
                    "startDate": cursor.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                    "endDate": slice_end.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                    "pageSize": 100,
                    "page": page,
                }
                response = self._get(
                    f"{self.settings.toast_api_host}/orders/v2/ordersBulk",
                    params,
                )
                response.raise_for_status()
                batch = response.json()
                if not isinstance(batch, list) or not batch:
                    break
                for order in batch:
                    guid = str(order.get("guid") or "")
                    if guid and guid not in seen:
                        seen.add(guid)
                        orders.append(order)
                if len(batch) < 100:
                    break
                page += 1
            cursor = slice_end
        mono = time.monotonic()
        if orders or mono - self._heartbeat_at >= HEARTBEAT_EVERY_SECONDS:
            logger.info(
                "Toast pulled %s orders (last %s min, Toast time %s UTC)",
                len(orders),
                lookback_minutes,
                end.strftime("%Y-%m-%d %H:%M"),
            )
            self._heartbeat_at = mono
        return orders
