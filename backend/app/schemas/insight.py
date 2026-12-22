"""AI Marketing Insights schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

InsightStatus = Literal["open", "applied", "dismissed"]


class InsightItem(BaseModel):
    id: int
    title: str
    category: str
    severity: Literal["critical", "warning", "opportunity", "positive", "info"]
    status: InsightStatus
    source: Literal["ollama", "analytics_fallback"]
    model_name: str | None
    campaign_id: int | None
    campaign_name: str | None
    channel_id: int | None
    channel_name: str | None
    summary: str
    recommendation: str
    expected_impact: str
    estimated_budget_delta: float | None
    confidence: float
    evidence: dict
    created_at: datetime


class InsightStatusUpdateRequest(BaseModel):
    status: InsightStatus


class InsightGenerateRequest(BaseModel):
    use_ollama: bool = True
    start_date: str | None = None
    end_date: str | None = None


class BudgetReallocationItem(BaseModel):
    campaign_id: int
    campaign_name: str
    channel_name: str
    current_spend: float
    current_roas: float | None
    recommended_delta: float
    projected_spend: float
    rationale: str


class EngineStatusResponse(BaseModel):
    ollama_enabled: bool
    ollama_reachable: bool
    configured_model: str
    active_mode: Literal["ollama", "analytics_fallback"]
    status_message: str


class InsightsOverviewResponse(BaseModel):
    engine: EngineStatusResponse
    summary_counts: dict[str, int]
    insights: list[InsightItem]
    budget_reallocation: list[BudgetReallocationItem]
    disclaimer: str
