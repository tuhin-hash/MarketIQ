"""AI Marketing Insights endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.insight import (
    InsightGenerateRequest,
    InsightItem,
    InsightStatusUpdateRequest,
    InsightsOverviewResponse,
)
from app.services.ai_insights_service import (
    generate_and_persist_insights,
    get_insights_overview,
    update_insight_status,
)

router = APIRouter(prefix="/insights", tags=["AI Insights"])


@router.get("", response_model=InsightsOverviewResponse)
def list_insights(
    category: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return get_insights_overview(db, category=category, severity=severity, status_filter=status_filter)


@router.post("/generate", response_model=InsightsOverviewResponse)
def generate_insights(
    payload: InsightGenerateRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    sd = date.fromisoformat(payload.start_date) if payload.start_date else None
    ed = date.fromisoformat(payload.end_date) if payload.end_date else None
    return generate_and_persist_insights(db, use_ollama=payload.use_ollama, start_date=sd, end_date=ed)


@router.patch("/{insight_id}/status", response_model=InsightItem)
def patch_insight_status(
    insight_id: int,
    payload: InsightStatusUpdateRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return update_insight_status(db, insight_id, payload.status)
