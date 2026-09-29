from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.clients.makrshakr import MakrShakrClient
from app.clients.toast import ToastClient
from app.config import get_settings
from app.database import get_db
from app.models import DrinkMapping, RobotRequest
from app.schemas import HealthOut, MappingOut, PollOut, RequestOut

router = APIRouter()


@router.get("/health", response_model=HealthOut)
def health() -> HealthOut:
    settings = get_settings()
    return HealthOut(
        status="ok",
        env=settings.app_env,
        trigger=settings.order_trigger,
        dispatch_enabled=settings.dispatch_enabled,
        makr_host=settings.makr_shakr_base_url,
        production_dispatch_armed=settings.allow_production_dispatch,
        poller_enabled=settings.poller_enabled,
    )


@router.get("/health/toast")
def health_toast() -> dict:
    client = ToastClient(get_settings())
    try:
        return client.health()
    finally:
        client.close()


@router.get("/health/makrshakr")
def health_makr() -> dict:
    client = MakrShakrClient(get_settings())
    try:
        return client.health()
    finally:
        client.close()


@router.get("/mappings", response_model=list[MappingOut])
def list_mappings(db: Session = Depends(get_db)) -> list[MappingOut]:
    rows = db.query(DrinkMapping).order_by(DrinkMapping.toast_name).all()
    return [
        MappingOut(
            toast_name=row.toast_name,
            toast_item_guid=row.toast_item_guid,
            makr_shakr_recipe_id=row.makr_shakr_recipe_id,
            makr_shakr_name=row.makr_shakr_name,
            enabled=row.enabled,
        )
        for row in rows
    ]


@router.get("/requests", response_model=list[RequestOut])
def list_requests(limit: int = 50, db: Session = Depends(get_db)) -> list[RequestOut]:
    rows = (
        db.query(RobotRequest)
        .order_by(RobotRequest.id.desc())
        .limit(min(max(limit, 1), 200))
        .all()
    )
    return [
        RequestOut(
            id=row.id,
            toast_order_guid=row.toast_order_guid,
            selection_guid=row.selection_guid,
            unit_index=row.unit_index,
            toast_item_name=row.toast_item_name,
            recipe_id=row.makr_shakr_recipe_id,
            status=row.status,
            makr_drink_id=row.makr_shakr_drink_id,
            error=row.error_message,
            attempts=row.attempt_count,
        )
        for row in rows
    ]


@router.post("/jobs/poll", response_model=PollOut)
def poll_now() -> PollOut:
    from app import runtime

    if runtime.poller is None:
        return PollOut(status="error", processed_rows=0, detail="poller not started")
    count = runtime.poller.poll_once()
    return PollOut(status="ok", processed_rows=count)
