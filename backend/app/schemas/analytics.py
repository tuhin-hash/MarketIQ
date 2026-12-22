"""Dashboard and marketing analytics schemas."""

from datetime import date

from pydantic import BaseModel


class KpiDelta(BaseModel):
    value: float | None
    previous_value: float | None
    change_pct: float | None


class DashboardSummaryResponse(BaseModel):
    start_date: date | None
    end_date: date | None
    total_campaigns: int
    active_campaigns: int
    total_budget: float
    total_spend: KpiDelta
    total_revenue: KpiDelta
    impressions: KpiDelta
    clicks: KpiDelta
    conversions: KpiDelta
    avg_ctr: KpiDelta
    avg_cpc: KpiDelta
    avg_cpa: KpiDelta
    conversion_rate: KpiDelta
    roas: KpiDelta
    roi: KpiDelta
    budget_utilization: float | None
    trends: list[dict]
    channel_breakdown: list[dict]
    recent_campaigns: list[dict]
    key_insights: list[dict]
    data_disclaimer: str


class FunnelStage(BaseModel):
    stage: str
    count: int
    conversion_from_previous: float | None
    share_of_top: float | None


class AnomalyItem(BaseModel):
    metric_date: date
    campaign_id: int
    campaign_name: str
    channel_name: str
    metric: str
    value: float
    baseline_mean: float
    z_score: float
    direction: str


class AnalyticsOverviewResponse(BaseModel):
    start_date: date | None
    end_date: date | None
    granularity: str
    kpis: dict[str, float | int | None]
    trends: list[dict]
    channel_comparison: list[dict]
    campaign_comparison: list[dict]
    funnel: list[FunnelStage]
    budget_utilization: list[dict]
    anomalies: list[AnomalyItem]
    formula_reference: list[dict[str, str]]
    data_disclaimer: str
