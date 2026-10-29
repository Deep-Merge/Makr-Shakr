from datetime import datetime, timedelta, timezone

import httpx

from app.clients.toast import ToastClient
from app.config import Settings


class _Response:
    def __init__(self, payload: dict, status: int = 200) -> None:
        self._payload = payload
        self.status_code = status

    def json(self) -> dict:
        return self._payload

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            request = httpx.Request("GET", "https://ws-api.toasttab.com/orders")
            response = httpx.Response(self.status_code, request=request)
            raise httpx.HTTPStatusError("error", request=request, response=response)


class _Http:
    def __init__(self) -> None:
        self.posts = 0
        self.gets: list[int] = []
        self._orders_status = [401, 200]

    def post(self, url: str, json: dict | None = None) -> _Response:  # noqa: A002
        self.posts += 1
        return _Response({"token": {"accessToken": f"tok-{self.posts}", "expiresIn": 3600}})

    def get(self, url: str, headers: dict | None = None, params: dict | None = None) -> _Response:
        status = self._orders_status.pop(0) if self._orders_status else 200
        self.gets.append(status)
        if status == 401:
            return _Response({}, 401)
        return _Response([])

    def close(self) -> None:
        return None


def test_token_is_reused_until_it_expires() -> None:
    http = _Http()
    client = ToastClient(Settings(), client=http)  # type: ignore[arg-type]
    assert client._bearer() == "tok-1"
    assert client._bearer() == "tok-1"
    assert http.posts == 1

    client._token_expires = datetime.now(timezone.utc) - timedelta(seconds=1)
    assert client._bearer() == "tok-2"
    assert http.posts == 2


def test_rejected_token_logs_in_once_and_retries() -> None:
    http = _Http()
    client = ToastClient(Settings(), client=http)  # type: ignore[arg-type]
    orders = client.fetch_orders(5)
    assert orders == []
    assert http.posts == 2
    assert http.gets == [401, 200]
