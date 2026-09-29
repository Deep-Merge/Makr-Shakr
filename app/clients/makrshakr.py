from __future__ import annotations

import logging

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)


class MakrShakrClient:
    def __init__(self, settings: Settings, client: httpx.Client | None = None) -> None:
        self.settings = settings
        self._http = client or httpx.Client(timeout=45.0)

    def close(self) -> None:
        self._http.close()

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.settings.makr_shakr_jwt}",
            "bar": self.settings.makr_shakr_bar_id,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }

    def health(self) -> dict[str, str]:
        try:
            response = self._http.get(f"{self.settings.makr_shakr_base_url}/bar", headers=self._headers())
            response.raise_for_status()
            bar = response.json()
            return {
                "status": "ok",
                "bar": str(bar.get("name") or ""),
                "barStatus": str(bar.get("status") or ""),
            }
        except Exception as exc:  # noqa: BLE001
            return {"status": "error", "detail": str(exc)}

    def create_drink(self, recipe_id: str, order_name: str) -> dict:
        self.settings.assert_dispatch_allowed()
        response = self._http.post(
            f"{self.settings.makr_shakr_base_url}/drink/create",
            headers=self._headers(),
            json={"recipeId": recipe_id, "orderName": order_name},
        )
        response.raise_for_status()
        payload = response.json()
        logger.info(
            "Makr Shakr created drink id=%s recipe=%s",
            payload.get("id"),
            recipe_id,
        )
        return payload
