"""Synthetic CRM customer model for RFM and K-Means segmentation."""

from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Customer(Base):
    __tablename__ = "customers"
    __table_args__ = (
        Index("ix_customers_region_tier", "region", "loyalty_tier"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    customer_code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    region: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    country: Mapped[str] = mapped_column(String(80), nullable=False)
    loyalty_tier: Mapped[str] = mapped_column(String(32), nullable=False, default="Standard")
    acquisition_channel_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("marketing_channels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    signup_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    acquisition_channel = relationship("MarketingChannel", back_populates="customers")
    transactions = relationship(
        "CustomerTransaction", back_populates="customer", cascade="all, delete-orphan", passive_deletes=True
    )
