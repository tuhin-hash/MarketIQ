"""Channel performance endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.channel import ChannelsOverviewResponse
from app.services.channel_service import get_channels_overview

router = APIRouter(prefix="/channels", tags=["Channels"])


@router.get("", response_model=ChannelsOverviewResponse)
def channels_overview(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return get_channels_overview(db, start_date=start_date, end_date=end_date)
