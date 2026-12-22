"""Campaign CRUD, KPI summary, and comparison schemas."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

CampaignStatus = Literal["active", "paused", "completed", "draft"]


class CampaignMetricsSummary(BaseModel):
    impressions: int = 0
    reach: int = 0
    clicks: int = 0
    conversions: int = 0
    spend: float = 0.0
    revenue: float = 0.0
    profit: float = 0.0
    ctr: float | None = None
    cpc: float | None = None
    cpa: float | None = None
    cpm: float | None = None
    conversion_rate: float | None = None
    roas: float | None = None
    roi: float | None = None
    aov: float | None = None
    budget_utilization: float | None = None


class DailyMetricPoint(BaseModel):
    metric_date: date
    impressions: int
    reach: int
    clicks: int
    conversions: int
    spend: float
    revenue: float
    ctr: float | None
    cpc: float | None
    cpa: float | None
    conversion_rate: float | None
    roas: float | None


class CampaignCreateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=180)
    code: str | None = Field(default=None, max_length=40)
    channel_id: int = Field(..., gt=0)
    status: CampaignStatus = "active"
    objective: str = Field(default="Conversions", min_length=2, max_length=60)
    target_audience: str = Field(default="High-Intent Digital Buyers", min_length=2, max_length=160)
    region: str = Field(default="North America", min_length=2, max_length=80)
    budget: float = Field(..., ge=0, le=100_000_000)
    target_roas: float = Field(default=3.0, ge=0, le=100)
    start_date: date
    end_date: date
    notes: str = Field(default="", max_length=2000)
    # Optional initial baseline metrics so newly created campaigns immediately reflect in analytics
    initial_impressions: int = Field(default=0, ge=0)
    initial_clicks: int = Field(default=0, ge=0)
    initial_conversions: int = Field(default=0, ge=0)
    initial_spend: float = Field(default=0.0, ge=0)
    initial_revenue: float = Field(default=0.0, ge=0)

    @model_validator(mode="after")
    def validate_dates_and_funnel(self) -> "CampaignCreateRequest":
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date.")
        if self.initial_clicks > self.initial_impressions:
            raise ValueError("initial_clicks cannot exceed initial_impressions.")
        if self.initial_conversions > self.initial_clicks:
            raise ValueError("initial_conversions cannot exceed initial_clicks.")
        return self


class CampaignUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=180)
    channel_id: int | None = Field(default=None, gt=0)
    status: CampaignStatus | None = None
    objective: str | None = Field(default=None, min_length=2, max_length=60)
    target_audience: str | None = Field(default=None, min_length=2, max_length=160)
    region: str | None = Field(default=None, min_length=2, max_length=80)
    budget: float | None = Field(default=None, ge=0, le=100_000_000)
    target_roas: float | None = Field(default=None, ge=0, le=100)
    start_date: date | None = None
    end_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class CampaignItem(BaseModel):
    id: int
    code: str
    name: str
    channel_id: int
    channel_name: str
    channel_slug: str
    channel_color: str
    status: CampaignStatus
    objective: str
    target_audience: str
    region: str
    budget: float
    target_roas: float
    start_date: date
    end_date: date
    notes: str
    created_at: datetime
    updated_at: datetime
    performance_tier: Literal["top", "strong", "average", "underperforming", "no_data"]
    metrics: CampaignMetricsSummary


class CampaignDetailResponse(CampaignItem):
    daily_trend: list[DailyMetricPoint]


class CampaignCompareRequest(BaseModel):
    campaign_ids: list[int] = Field(..., min_length=2, max_length=5)


class CampaignCompareResponse(BaseModel):
    campaigns: list[CampaignItem]
    winner_roas_id: int | None
    winner_revenue_id: int | None
    winner_ctr_id: int | None
    lowest_cpa_id: int | None
