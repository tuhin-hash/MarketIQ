"""Daily campaign performance metrics model."""

from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DailyCampaignMetric(Base):
    __tablename__ = "daily_campaign_metrics"
    __table_args__ = (
        UniqueConstraint("campaign_id", "metric_date", name="uq_daily_metrics_campaign_date"),
        CheckConstraint("impressions >= 0", name="ck_metrics_impressions_non_neg"),
        CheckConstraint("clicks >= 0", name="ck_metrics_clicks_non_neg"),
        CheckConstraint("conversions >= 0", name="ck_metrics_conversions_non_neg"),
        CheckConstraint("spend >= 0", name="ck_metrics_spend_non_neg"),
        CheckConstraint("revenue >= 0", name="ck_metrics_revenue_non_neg"),
        CheckConstraint("clicks <= impressions", name="ck_metrics_clicks_lte_impressions"),
        CheckConstraint("conversions <= clicks", name="ck_metrics_conversions_lte_clicks"),
        Index("ix_daily_metrics_date", "metric_date"),
        Index("ix_daily_metrics_campaign_date", "campaign_id", "metric_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    metric_date: Mapped[date] = mapped_column(Date, nullable=False)
    impressions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reach: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    clicks: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    conversions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    spend: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    revenue: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    campaign = relationship("Campaign", back_populates="daily_metrics")
