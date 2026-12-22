"""Customer segmentation endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.segmentation import SegmentationResponse
from app.services.segmentation_service import run_customer_segmentation

router = APIRouter(prefix="/segmentation", tags=["Customer Segmentation"])


@router.get("", response_model=SegmentationResponse)
def get_segmentation(
    n_clusters: int = Query(default=4, ge=3, le=6),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return run_customer_segmentation(db, n_clusters=n_clusters)
