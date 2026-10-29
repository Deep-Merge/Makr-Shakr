from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)


class ToastClient:
    def __init__(self, settings: Settings, client: httpx.Client | None = None) -> None:
        self.settings = settings
        self._token: str | None = None
        self._token_expires: datetime | None = None
        self._http = client or httpx.Client(timeout=45.0)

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
        response.raise_for_status()
        payload = response.json()
        token = ((payload.get("token") or {}).get("accessToken")) or ""
        expires_in = int((payload.get("token") or {}).get("expiresIn") or 3600)
        if not token:
            raise RuntimeError("Toast login succeeded but returned no access token.")
        self._token = token
        self._token_expires = datetime.now(timezone.utc) + timedelta(seconds=max(expires_in - 60, 30))
        logger.info("Toast login ok")
        return token

    def _bearer(self) -> str:
        now = datetime.now(timezone.utc)
        if not self._token or not self._token_expires or now >= self._token_expires:
            self.login()
        assert self._token
        return self._token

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
        return response

    def health(self) -> dict[str, str]:
        try:
            self.login()
            return {"status": "ok"}
        except Exception as exc:  # noqa: BLE001
            return {"status": "error", "detail": str(exc)}

    def fetch_orders(self, lookback_minutes: int) -> list[dict]:
        end = datetime.now(timezone.utc)
        start = end - timedelta(minutes=lookback_minutes)
        # Toast ordersBulk window is at most one hour — walk in 60-minute slices.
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
        logger.info("Toast pulled %s orders (%s min lookback)", len(orders), lookback_minutes)
        return orders
