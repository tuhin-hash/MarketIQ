"""Exported report history model."""

from datetime import date, datetime, timezone

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ReportHistory(Base):
    __tablename__ = "report_history"
    __table_args__ = (
        CheckConstraint(
            "report_format IN ('csv', 'pdf')",
            name="ck_reports_format_valid",
        ),
        CheckConstraint(
            "report_type IN ('campaign_performance', 'channel_performance', 'roi_summary', 'date_range_executive')",
            name="ck_reports_type_valid",
        ),
        Index("ix_reports_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    report_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    report_format: Mapped[str] = mapped_column(String(12), nullable=False)
    file_name: Mapped[str] = mapped_column(String(240), nullable=False)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    filters: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    summary_snapshot: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    row_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    generated_by_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    generator = relationship("User", back_populates="reports")
