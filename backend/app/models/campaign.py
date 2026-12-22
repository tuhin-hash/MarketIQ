"""Marketing campaign model."""

from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Campaign(Base):
    __tablename__ = "campaigns"
    __table_args__ = (
        CheckConstraint("budget >= 0", name="ck_campaigns_budget_non_negative"),
        CheckConstraint("end_date >= start_date", name="ck_campaigns_valid_date_range"),
        CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'draft')",
            name="ck_campaigns_status_valid",
        ),
        Index("ix_campaigns_channel_status", "channel_id", "status"),
        Index("ix_campaigns_dates", "start_date", "end_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    channel_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("marketing_channels.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    created_by_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="active", index=True)
    objective: Mapped[str] = mapped_column(String(60), nullable=False, default="Conversions")
    target_audience: Mapped[str] = mapped_column(String(160), nullable=False, default="Broad Digital Buyers")
    region: Mapped[str] = mapped_column(String(80), nullable=False, default="North America")
    budget: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    target_roas: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False, default=Decimal("3.00"))
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    channel = relationship("MarketingChannel", back_populates="campaigns")
    owner = relationship("User", back_populates="campaigns")
    daily_metrics = relationship(
        "DailyCampaignMetric", back_populates="campaign", cascade="all, delete-orphan", passive_deletes=True
    )
    transactions = relationship("CustomerTransaction", back_populates="campaign")
    insights = relationship("AIInsight", back_populates="campaign")
