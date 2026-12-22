"""Dashboard overview and marketing analytics query orchestration service."""

from __future__ import annotations

from datetime import date, timedelta

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.campaign import Campaign
from app.models.channel import MarketingChannel
from app.models.insight import AIInsight
from app.models.metric import DailyCampaignMetric
from app.services.analytics_engine import (
    DATA_DISCLAIMER,
    FORMULA_REFERENCE,
    aggregate_trends,
    build_conversion_funnel,
    build_delta,
    compute_kpi_bundle,
    detect_anomalies,
    resolve_date_range,
)
from app.services.campaign_service import list_campaigns
from app.services.channel_service import get_channels_overview


def _load_metrics_dataframe(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
    channel_id: int | None = None,
) -> pd.DataFrame:
    stmt = (
        select(
            DailyCampaignMetric.metric_date,
            DailyCampaignMetric.campaign_id,
            Campaign.name.label("campaign_name"),
            Campaign.channel_id,
            MarketingChannel.name.label("channel_name"),
            MarketingChannel.brand_color.label("channel_color"),
            DailyCampaignMetric.impressions,
            DailyCampaignMetric.reach,
            DailyCampaignMetric.clicks,
            DailyCampaignMetric.conversions,
            DailyCampaignMetric.spend,
            DailyCampaignMetric.revenue,
        )
        .join(Campaign, Campaign.id == DailyCampaignMetric.campaign_id)
        .join(MarketingChannel, MarketingChannel.id == Campaign.channel_id)
    )
    if start_date:
        stmt = stmt.where(DailyCampaignMetric.metric_date >= start_date)
    if end_date:
        stmt = stmt.where(DailyCampaignMetric.metric_date <= end_date)
    if channel_id:
        stmt = stmt.where(Campaign.channel_id == channel_id)

    rows = db.execute(stmt).all()
    if not rows:
        return pd.DataFrame(
            columns=[
                "metric_date",
                "campaign_id",
                "campaign_name",
                "channel_id",
                "channel_name",
                "channel_color",
                "impressions",
                "reach",
                "clicks",
                "conversions",
                "spend",
                "revenue",
            ]
        )

    df = pd.DataFrame(rows, columns=[
        "metric_date",
        "campaign_id",
        "campaign_name",
        "channel_id",
        "channel_name",
        "channel_color",
        "impressions",
        "reach",
        "clicks",
        "conversions",
        "spend",
        "revenue",
    ])
    for col in ("spend", "revenue"):
        df[col] = df[col].astype(float)
    for col in ("impressions", "reach", "clicks", "conversions"):
        df[col] = df[col].astype(int)
    return df


def _bundle_from_df(df: pd.DataFrame, budget: float = 0.0) -> dict[str, int | float | None]:
    if df.empty:
        return compute_kpi_bundle(0, 0, 0, 0.0, 0.0, budget=budget, reach=0)
    return compute_kpi_bundle(
        impressions=df["impressions"].sum(),
        reach=df["reach"].sum(),
        clicks=df["clicks"].sum(),
        conversions=df["conversions"].sum(),
        spend=df["spend"].sum(),
        revenue=df["revenue"].sum(),
        budget=budget,
    )


def get_dashboard_summary(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
    channel_id: int | None = None,
) -> dict:
    bounds = db.execute(
        select(func.min(DailyCampaignMetric.metric_date), func.max(DailyCampaignMetric.metric_date))
    ).one()
    min_d, max_d = bounds[0], bounds[1]
    res_start, res_end = resolve_date_range(start_date, end_date, min_d, max_d)

    curr_df = _load_metrics_dataframe(db, res_start, res_end, channel_id)
    prev_bundle = None
    if res_start and res_end:
        span_days = max(1, (res_end - res_start).days + 1)
        prev_end = res_start - timedelta(days=1)
        prev_start = prev_end - timedelta(days=span_days - 1)
        prev_df = _load_metrics_dataframe(db, prev_start, prev_end, channel_id)
        if not prev_df.empty:
            prev_bundle = _bundle_from_df(prev_df)

    campaign_stmt = select(Campaign)
    if channel_id:
        campaign_stmt = campaign_stmt.where(Campaign.channel_id == channel_id)
    all_campaigns = db.execute(campaign_stmt).scalars().all()
    total_budget = sum(float(c.budget) for c in all_campaigns)
    active_campaigns = sum(1 for c in all_campaigns if c.status == "active")

    curr = _bundle_from_df(curr_df, budget=total_budget)

    def _d(key: str) -> dict:
        prev_val = prev_bundle.get(key) if prev_bundle else None
        return build_delta(
            float(curr[key]) if curr[key] is not None else None,
            float(prev_val) if prev_val is not None else None,
        )

    granularity = "monthly" if (res_start and res_end and (res_end - res_start).days > 140) else "weekly"
    trends = aggregate_trends(curr_df, granularity=granularity)
    channels_data = get_channels_overview(db, res_start, res_end)["channels"]
    recent_campaigns = list_campaigns(
        db,
        channel_id=channel_id,
        start_date=res_start,
        end_date=res_end,
        sort_by="revenue",
        sort_dir="desc",
        page=1,
        page_size=6,
    )["items"]

    insight_rows = (
        db.execute(
            select(AIInsight)
            .options(joinedload(AIInsight.campaign), joinedload(AIInsight.channel))
            .where(AIInsight.status == "open")
            .order_by(AIInsight.created_at.desc())
            .limit(4)
        )
        .scalars()
        .all()
    )
    key_insights = [
        {
            "id": ins.id,
            "title": ins.title,
            "category": ins.category,
            "severity": ins.severity,
            "source": ins.source,
            "summary": ins.summary,
            "expected_impact": ins.expected_impact,
            "campaign_name": ins.campaign.name if ins.campaign else None,
            "channel_name": ins.channel.name if ins.channel else None,
        }
        for ins in insight_rows
    ]

    return {
        "start_date": res_start,
        "end_date": res_end,
        "total_campaigns": len(all_campaigns),
        "active_campaigns": active_campaigns,
        "total_budget": round(total_budget, 2),
        "total_spend": _d("spend"),
        "total_revenue": _d("revenue"),
        "impressions": _d("impressions"),
        "clicks": _d("clicks"),
        "conversions": _d("conversions"),
        "avg_ctr": _d("ctr"),
        "avg_cpc": _d("cpc"),
        "avg_cpa": _d("cpa"),
        "conversion_rate": _d("conversion_rate"),
        "roas": _d("roas"),
        "roi": _d("roi"),
        "budget_utilization": curr["budget_utilization"],
        "trends": trends,
        "channel_breakdown": channels_data,
        "recent_campaigns": recent_campaigns,
        "key_insights": key_insights,
        "data_disclaimer": DATA_DISCLAIMER,
    }


def get_analytics_overview(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
    channel_id: int | None = None,
    granularity: str = "monthly",
) -> dict:
    bounds = db.execute(
        select(func.min(DailyCampaignMetric.metric_date), func.max(DailyCampaignMetric.metric_date))
    ).one()
    res_start, res_end = resolve_date_range(start_date, end_date, bounds[0], bounds[1])

    df = _load_metrics_dataframe(db, res_start, res_end, channel_id)
    safe_gran = granularity if granularity in ("daily", "weekly", "monthly") else "monthly"

    campaign_stmt = select(Campaign).options(joinedload(Campaign.channel))
    if channel_id:
        campaign_stmt = campaign_stmt.where(Campaign.channel_id == channel_id)
    campaigns = db.execute(campaign_stmt).scalars().all()
    total_budget = sum(float(c.budget) for c in campaigns)

    kpis = _bundle_from_df(df, budget=total_budget)
    trends = aggregate_trends(df, granularity=safe_gran)
    funnel = build_conversion_funnel(
        impressions=int(kpis["impressions"] or 0),
        clicks=int(kpis["clicks"] or 0),
        conversions=int(kpis["conversions"] or 0),
    )
    channel_comparison = get_channels_overview(db, res_start, res_end)["channels"]

    campaigns_enriched = list_campaigns(
        db,
        channel_id=channel_id,
        start_date=res_start,
        end_date=res_end,
        sort_by="revenue",
        sort_dir="desc",
        page=1,
        page_size=50,
    )["items"]

    budget_utilization = [
        {
            "campaign_id": c["id"],
            "campaign_name": c["name"],
            "code": c["code"],
            "channel_name": c["channel_name"],
            "channel_color": c["channel_color"],
            "status": c["status"],
            "budget": c["budget"],
            "spend": c["metrics"]["spend"],
            "remaining": round(max(0.0, c["budget"] - c["metrics"]["spend"]), 2),
            "utilization_pct": c["metrics"]["budget_utilization"] or 0.0,
            "roas": c["metrics"]["roas"],
        }
        for c in campaigns_enriched
        if c["budget"] > 0
    ]
    budget_utilization.sort(key=lambda x: x["utilization_pct"], reverse=True)

    # Anomaly detection operates on full daily series for statistical baseline
    anomalies_df = _load_metrics_dataframe(db, channel_id=channel_id)
    anomalies = detect_anomalies(anomalies_df, z_threshold=2.4, limit=10)

    return {
        "start_date": res_start,
        "end_date": res_end,
        "granularity": safe_gran,
        "kpis": kpis,
        "trends": trends,
        "channel_comparison": channel_comparison,
        "campaign_comparison": campaigns_enriched[:15],
        "funnel": funnel,
        "budget_utilization": budget_utilization[:16],
        "anomalies": anomalies,
        "formula_reference": FORMULA_REFERENCE,
        "data_disclaimer": DATA_DISCLAIMER,
    }
