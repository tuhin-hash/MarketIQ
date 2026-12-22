"""Marketing channel lookup model."""

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MarketingChannel(Base):
    __tablename__ = "marketing_channels"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(60), nullable=False, unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False)  # paid, organic, owned
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    brand_color: Mapped[str] = mapped_column(String(16), nullable=False, default="#3B82F6")
    is_paid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    data_source_note: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        default="Synthetic demonstration dataset (no live platform API connection)",
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    campaigns = relationship("Campaign", back_populates="channel")
    customers = relationship("Customer", back_populates="acquisition_channel")
    transactions = relationship("CustomerTransaction", back_populates="channel")
    insights = relationship("AIInsight", back_populates="channel")
