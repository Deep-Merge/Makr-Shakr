from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PRODUCTION_HOST_MARKERS = ("ws-door.makrshakr.app",)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "staging"
    log_level: str = "INFO"
    order_trigger: Literal["paid", "sent"] = "sent"
    poll_interval_seconds: int = Field(default=30, ge=5, le=3600)
    poll_lookback_minutes: int = Field(default=180, ge=5, le=24 * 60)
    dispatch_enabled: bool = True
    allow_production_dispatch: bool = False
    poller_enabled: bool = True
    database_url: str = "sqlite:///./data/integration.db"

    toast_api_host: str = "https://ws-api.toasttab.com"
    toast_client_id: str = ""
    toast_client_secret: str = ""
    toast_restaurant_guid: str = "d972c393-f669-4472-80bd-bd4e73bb4c48"

    makr_shakr_base_url: str = "https://test-api.makrshakr.app"
    makr_shakr_bar_id: str = "669787a5813676690d503eaf"
    makr_shakr_jwt: str = ""

    @field_validator("makr_shakr_base_url")
    @classmethod
    def strip_trailing_slash(cls, value: str) -> str:
        return value.rstrip("/")

    @property
    def is_production_makr_host(self) -> bool:
        host = self.makr_shakr_base_url.lower()
        return any(marker in host for marker in PRODUCTION_HOST_MARKERS)

    @property
    def mapping_csv_path(self) -> Path:
        root = Path(__file__).resolve().parent.parent
        if self.is_production_makr_host:
            return root / "data" / "drink_mappings.live.csv"
        return root / "data" / "drink_mappings.csv"

    def assert_dispatch_allowed(self) -> None:
        if not self.dispatch_enabled:
            raise RuntimeError("Dispatch is disabled (DISPATCH_ENABLED=false).")
        if self.is_production_makr_host and not self.allow_production_dispatch:
            raise RuntimeError(
                "Refusing production Makr Shakr host. "
                "Set ALLOW_PRODUCTION_DISPATCH=true only for a scheduled live test."
            )


@lru_cache
def get_settings() -> Settings:
    return Settings()
