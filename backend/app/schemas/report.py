"""Report generation and history schemas."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

ReportType = Literal[
    "campaign_performance",
    "channel_performance",
    "roi_summary",
    "date_range_executive",
]
ReportFormat = Literal["csv", "pdf"]


class ReportGenerateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    report_type: ReportType = "campaign_performance"
    report_format: ReportFormat = "csv"
    start_date: date | None = None
    end_date: date | None = None
    channel_id: int | None = None
    status: str | None = None


class ReportHistoryItem(BaseModel):
    id: int
    title: str
    report_type: ReportType
    report_format: ReportFormat
    file_name: str
    start_date: date | None
    end_date: date | None
    filters: dict
    summary_snapshot: dict
    row_count: int
    generated_by_name: str | None
    created_at: datetime


class ReportPreviewResponse(BaseModel):
    title: str
    report_type: ReportType
    columns: list[str]
    rows: list[dict]
    summary: dict
    row_count: int
