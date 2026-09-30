import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["ORDER_TRIGGER"] = "sent"
os.environ["DISPATCH_ENABLED"] = "true"
os.environ["POLLER_ENABLED"] = "false"
os.environ["ALLOW_PRODUCTION_DISPATCH"] = "false"
os.environ["TOAST_CLIENT_ID"] = "test"
os.environ["TOAST_CLIENT_SECRET"] = "test"
os.environ["MAKR_SHAKR_JWT"] = "test"
os.environ["MAKR_SHAKR_BASE_URL"] = "https://test-api.makrshakr.app"
os.environ["MAKR_SHAKR_BAR_ID"] = "669787a5813676690d503eaf"
os.environ["APP_ENV"] = "test"

from collections.abc import Generator  # noqa: E402

import pytest  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.database import SessionLocal, reset_db  # noqa: E402
from app.models import DrinkMapping  # noqa: E402


@pytest.fixture()
def db() -> Generator[Session, None, None]:
    reset_db()
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def mapped_db(db: Session) -> Session:
    db.add(
        DrinkMapping(
            toast_name="Smash Bandicoot",
            toast_item_guid="0c2ef898-e812-474d-a6e6-30bdeb58d4d4",
            makr_shakr_recipe_id="6abaf91ca23b9b75b4014836",
            makr_shakr_name="Smash Bandicoot",
            enabled=True,
        )
    )
    db.commit()
    return db
