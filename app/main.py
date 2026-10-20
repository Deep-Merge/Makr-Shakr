from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import __version__, runtime
from app.api.routes import router
from app.config import get_settings
from app.database import SessionLocal, init_db
from app.logging import setup_logging
from app.seed import seed_mappings
from app.services.poller import OrderPoller


@asynccontextmanager
async def lifespan(_app: FastAPI):
    setup_logging()
    init_db()
    db = SessionLocal()
    try:
        seed_mappings(db, production=get_settings().is_production_makr_host)
    finally:
        db.close()
    settings = get_settings()
    runtime.poller = OrderPoller(settings)
    if settings.poller_enabled:
        runtime.poller.start()
    yield
    if runtime.poller:
        runtime.poller.stop()


app = FastAPI(
    title="Toast × Makr Shakr Integration",
    version=__version__,
    lifespan=lifespan,
)
app.include_router(router)
