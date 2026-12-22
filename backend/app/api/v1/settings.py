"""Settings and profile management endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import check_database_health, get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.auth import (
    PasswordChangeRequest,
    ProfileUpdateRequest,
    UserPreferences,
    UserResponse,
)
from app.schemas.common import MessageResponse
from app.services.ai_insights_service import probe_ollama_status
from app.services.auth_service import change_password, update_preferences, update_profile

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.put("/profile", response_model=UserResponse)
def put_profile(
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    updated = update_profile(db, current_user, payload)
    return UserResponse.model_validate(updated)


@router.put("/preferences", response_model=UserResponse)
def put_preferences(
    payload: UserPreferences,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    updated = update_preferences(db, current_user, payload)
    return UserResponse.model_validate(updated)


@router.put("/password", response_model=MessageResponse)
def put_password(
    payload: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    change_password(db, current_user, payload)
    return MessageResponse(message="Password updated successfully.")


@router.get("/app-info")
def app_info(_: User = Depends(get_current_user)) -> dict:
    settings = get_settings()
    return {
        "app_name": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "database": check_database_health(),
        "ai_engine": probe_ollama_status(),
        "dataset_notice": "Synthetic marketing dataset seeded locally in PostgreSQL (no live ad-platform API connections).",
    }
