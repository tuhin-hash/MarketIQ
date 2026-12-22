"""AI marketing insight and recommendation model."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AIInsight(Base):
    __tablename__ = "ai_insights"
    __table_args__ = (
        CheckConstraint(
            "severity IN ('critical', 'warning', 'opportunity', 'positive', 'info')",
            name="ck_insights_severity_valid",
        ),
        CheckConstraint(
            "status IN ('open', 'applied', 'dismissed')",
            name="ck_insights_status_valid",
        ),
        CheckConstraint(
            "source IN ('ollama', 'analytics_fallback')",
            name="ck_insights_source_valid",
        ),
        Index("ix_insights_category_severity", "category", "severity"),
        Index("ix_insights_status_created", "status", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(24), nullable=False, default="info")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="open")
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="analytics_fallback")
    model_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    campaign_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True, index=True
    )
    channel_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("marketing_channels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    expected_impact: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    estimated_budget_delta: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    confidence: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("0.80"))
    evidence: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    campaign = relationship("Campaign", back_populates="insights")
    channel = relationship("MarketingChannel", back_populates="insights")
