"""Campaign management endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.campaign import (
    CampaignCompareRequest,
    CampaignCompareResponse,
    CampaignCreateRequest,
    CampaignDetailResponse,
    CampaignItem,
    CampaignUpdateRequest,
)
from app.schemas.common import MessageResponse, PaginatedResponse
from app.services.campaign_service import (
    compare_campaigns,
    create_campaign,
    delete_campaign,
    get_campaign_detail,
    list_campaigns,
    update_campaign,
)

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])


@router.get("", response_model=PaginatedResponse[CampaignItem])
def get_campaigns(
    search: str | None = Query(default=None, max_length=120),
    channel_id: int | None = Query(default=None, gt=0),
    status_filter: str | None = Query(default=None, alias="status"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    sort_by: str = Query(default="revenue"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return list_campaigns(
        db=db,
        search=search,
        channel_id=channel_id,
        status_filter=status_filter,
        start_date=start_date,
        end_date=end_date,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=CampaignDetailResponse, status_code=status.HTTP_201_CREATED)
def post_campaign(
    payload: CampaignCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return create_campaign(db, payload, current_user)


@router.post("/compare", response_model=CampaignCompareResponse)
def post_compare_campaigns(
    payload: CampaignCompareRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return compare_campaigns(db, payload.campaign_ids)


@router.get("/{campaign_id}", response_model=CampaignDetailResponse)
def get_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return get_campaign_detail(db, campaign_id)


@router.put("/{campaign_id}", response_model=CampaignDetailResponse)
def put_campaign(
    campaign_id: int,
    payload: CampaignUpdateRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return update_campaign(db, campaign_id, payload)


@router.delete("/{campaign_id}", response_model=MessageResponse)
def remove_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> MessageResponse:
    delete_campaign(db, campaign_id)
    return MessageResponse(message="Campaign deleted successfully.")
