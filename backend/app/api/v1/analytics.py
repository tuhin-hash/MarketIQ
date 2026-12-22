"""Marketing analytics endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.analytics import AnalyticsOverviewResponse
from app.services.dashboard_service import get_analytics_overview

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def analytics_overview(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    channel_id: int | None = Query(default=None, gt=0),
    granularity: str = Query(default="monthly", pattern="^(daily|weekly|monthly)$"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return get_analytics_overview(
        db=db,
        start_date=start_date,
        end_date=end_date,
        channel_id=channel_id,
        granularity=granularity,
    )
