import pytest

from app.config import Settings


def test_staging_host_is_not_production():
    settings = Settings(makr_shakr_base_url="https://test-api.makrshakr.app")
    assert settings.is_production_makr_host is False
    settings.assert_dispatch_allowed()


def test_production_host_refused_until_armed():
    settings = Settings(
        makr_shakr_base_url="https://ws-door.makrshakr.app",
        allow_production_dispatch=False,
        dispatch_enabled=True,
    )
    assert settings.is_production_makr_host is True
    with pytest.raises(RuntimeError, match="Refusing production"):
        settings.assert_dispatch_allowed()


def test_production_host_allowed_when_armed():
    settings = Settings(
        makr_shakr_base_url="https://ws-door.makrshakr.app",
        allow_production_dispatch=True,
        dispatch_enabled=True,
    )
    settings.assert_dispatch_allowed()


def test_dispatch_flag_blocks_even_staging():
    settings = Settings(
        makr_shakr_base_url="https://test-api.makrshakr.app",
        dispatch_enabled=False,
    )
    with pytest.raises(RuntimeError, match="Dispatch is disabled"):
        settings.assert_dispatch_allowed()


def test_trailing_slash_stripped():
    settings = Settings(makr_shakr_base_url="https://test-api.makrshakr.app/")
    assert settings.makr_shakr_base_url == "https://test-api.makrshakr.app"
