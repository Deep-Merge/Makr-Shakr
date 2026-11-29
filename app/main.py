from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, RedirectResponse

from app import __version__, runtime
from app.api.dashboard import router as dashboard_router
from app.api.routes import router
from app.config import get_settings
from app.database import SessionLocal, init_db
from app.logging import setup_logging
from app.seed import seed_mappings
from app.services.poller import OrderPoller

DASHBOARD_DIST = Path(__file__).resolve().parent.parent / "dashboard" / "dist"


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
app.include_router(dashboard_router)


@app.get("/dashboard", include_in_schema=False)
def dashboard_root() -> RedirectResponse:
    return RedirectResponse("/dashboard/")


@app.get("/dashboard/{path:path}", include_in_schema=False)
def dashboard(path: str) -> FileResponse:
    """Serve the built dashboard (npm run build in dashboard/). Unknown paths fall back to the SPA."""
    if not DASHBOARD_DIST.is_dir():
        raise HTTPException(status_code=404, detail="Dashboard not built. Run `npm run build` in dashboard/.")
    target = (DASHBOARD_DIST / path).resolve()
    if path and target.is_file() and DASHBOARD_DIST in target.parents:
        return FileResponse(target)
    return FileResponse(DASHBOARD_DIST / "index.html")
