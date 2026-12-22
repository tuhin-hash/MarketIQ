"""Authentication and user settings service."""

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, sanitize_text, verify_password
from app.models.user import User, default_user_preferences
from app.schemas.auth import (
    PasswordChangeRequest,
    ProfileUpdateRequest,
    UserLoginRequest,
    UserPreferences,
    UserRegisterRequest,
)


def register_user(db: Session, payload: UserRegisterRequest) -> tuple[User, str, int]:
    email = payload.email.strip().lower()
    existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=sanitize_text(payload.full_name, 120) or "MarketIQ User",
        email=email,
        password_hash=hash_password(payload.password),
        role="analyst",
        job_title=sanitize_text(payload.job_title, 120) or "Marketing Analyst",
        company=sanitize_text(payload.company, 120) or "MarketIQ Workspace",
        preferences=default_user_preferences(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token, expires_in = create_access_token(str(user.id), {"email": user.email, "role": user.role})
    return user, token, expires_in


def authenticate_user(db: Session, payload: UserLoginRequest) -> tuple[User, str, int]:
    email = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token, expires_in = create_access_token(str(user.id), {"email": user.email, "role": user.role})
    return user, token, expires_in


def update_profile(db: Session, user: User, payload: ProfileUpdateRequest) -> User:
    user.full_name = sanitize_text(payload.full_name, 120) or user.full_name
    user.job_title = sanitize_text(payload.job_title, 120) or user.job_title
    user.company = sanitize_text(payload.company, 120) or user.company
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_preferences(db: Session, user: User, prefs: UserPreferences) -> User:
    merged = {**default_user_preferences(), **(user.preferences or {}), **prefs.model_dump()}
    user.preferences = merged
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def change_password(db: Session, user: User, payload: PasswordChangeRequest) -> None:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    user.password_hash = hash_password(payload.new_password)
    db.add(user)
    db.commit()
