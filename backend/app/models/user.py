"""User account and dashboard preferences model."""

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def default_user_preferences() -> dict:
    return {
        "theme": "dark",
        "currency": "USD",
        "default_date_range": "90d",
        "compact_tables": False,
        "show_demo_banner": True,
        "auto_refresh_minutes": 0,
    }


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False, default="analyst")
    job_title: Mapped[str] = mapped_column(String(120), nullable=False, default="Marketing Analytics Associate")
    company: Mapped[str] = mapped_column(String(120), nullable=False, default="MarketIQ Demo Corp")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    preferences: Mapped[dict] = mapped_column(JSON, nullable=False, default=default_user_preferences)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    campaigns = relationship("Campaign", back_populates="owner")
    reports = relationship("ReportHistory", back_populates="generator")
