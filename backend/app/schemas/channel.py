"""Marketing channel schemas."""

from pydantic import BaseModel, ConfigDict


class ChannelBase(BaseModel):
    id: int
    slug: str
    name: str
    category: str
    description: str
    brand_color: str
    is_paid: bool
    data_source_note: str

    model_config = ConfigDict(from_attributes=True)


class ChannelPerformanceItem(ChannelBase):
    campaigns_count: int
    active_campaigns: int
    budget: float
    spend: float
    revenue: float
    profit: float
    impressions: int
    clicks: int
    conversions: int
    ctr: float | None
    cpc: float | None
    cpa: float | None
    cpm: float | None
    conversion_rate: float | None
    roas: float | None
    roi: float | None
    budget_utilization: float | None
    spend_share: float
    revenue_share: float


class ChannelTrendPoint(BaseModel):
    period: str
    values: dict[str, float]


class ChannelsOverviewResponse(BaseModel):
    channels: list[ChannelPerformanceItem]
    trend_revenue: list[ChannelTrendPoint]
    trend_spend: list[ChannelTrendPoint]
    data_disclaimer: str
