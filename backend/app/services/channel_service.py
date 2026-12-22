"""Channel performance aggregation service."""

from __future__ import annotations

from datetime import date

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.campaign import Campaign
from app.models.channel import MarketingChannel
from app.models.metric import DailyCampaignMetric
from app.services.analytics_engine import DATA_DISCLAIMER, compute_kpi_bundle, safe_div


def get_channels_overview(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict:
    channels = db.execute(select(MarketingChannel).order_by(MarketingChannel.id.asc())).scalars().all()
    campaigns = db.execute(select(Campaign)).scalars().all()

    campaign_counts: dict[int, int] = {ch.id: 0 for ch in channels}
    active_counts: dict[int, int] = {ch.id: 0 for ch in channels}
    budgets: dict[int, float] = {ch.id: 0.0 for ch in channels}
    for c in campaigns:
        campaign_counts[c.channel_id] = campaign_counts.get(c.channel_id, 0) + 1
        if c.status == "active":
            active_counts[c.channel_id] = active_counts.get(c.channel_id, 0) + 1
        budgets[c.channel_id] = budgets.get(c.channel_id, 0.0) + float(c.budget)

    metric_stmt = (
        select(
            Campaign.channel_id,
            func.coalesce(func.sum(DailyCampaignMetric.impressions), 0).label("impressions"),
            func.coalesce(func.sum(DailyCampaignMetric.reach), 0).label("reach"),
            func.coalesce(func.sum(DailyCampaignMetric.clicks), 0).label("clicks"),
            func.coalesce(func.sum(DailyCampaignMetric.conversions), 0).label("conversions"),
            func.coalesce(func.sum(DailyCampaignMetric.spend), 0).label("spend"),
            func.coalesce(func.sum(DailyCampaignMetric.revenue), 0).label("revenue"),
        )
        .join(Campaign, Campaign.id == DailyCampaignMetric.campaign_id)
        .group_by(Campaign.channel_id)
    )
    if start_date:
        metric_stmt = metric_stmt.where(DailyCampaignMetric.metric_date >= start_date)
    if end_date:
        metric_stmt = metric_stmt.where(DailyCampaignMetric.metric_date <= end_date)

    agg_rows = {row.channel_id: row for row in db.execute(metric_stmt).all()}
    total_spend = sum(float(r.spend) for r in agg_rows.values())
    total_revenue = sum(float(r.revenue) for r in agg_rows.values())

    channel_items: list[dict] = []
    for ch in channels:
        r = agg_rows.get(ch.id)
        bundle = compute_kpi_bundle(
            impressions=r.impressions if r else 0,
            reach=r.reach if r else 0,
            clicks=r.clicks if r else 0,
            conversions=r.conversions if r else 0,
            spend=r.spend if r else 0.0,
            revenue=r.revenue if r else 0.0,
            budget=budgets.get(ch.id, 0.0),
        )
        spend_share = safe_div(bundle["spend"], total_spend, multiplier=100.0, decimals=1) or 0.0
        rev_share = safe_div(bundle["revenue"], total_revenue, multiplier=100.0, decimals=1) or 0.0
        channel_items.append(
            {
                "id": ch.id,
                "slug": ch.slug,
                "name": ch.name,
                "category": ch.category,
                "description": ch.description,
                "brand_color": ch.brand_color,
                "is_paid": ch.is_paid,
                "data_source_note": ch.data_source_note,
                "campaigns_count": campaign_counts.get(ch.id, 0),
                "active_campaigns": active_counts.get(ch.id, 0),
                "budget": round(budgets.get(ch.id, 0.0), 2),
                "spend": bundle["spend"],
                "revenue": bundle["revenue"],
                "profit": bundle["profit"],
                "impressions": bundle["impressions"],
                "clicks": bundle["clicks"],
                "conversions": bundle["conversions"],
                "ctr": bundle["ctr"],
                "cpc": bundle["cpc"],
                "cpa": bundle["cpa"],
                "cpm": bundle["cpm"],
                "conversion_rate": bundle["conversion_rate"],
                "roas": bundle["roas"],
                "roi": bundle["roi"],
                "budget_utilization": bundle["budget_utilization"],
                "spend_share": spend_share,
                "revenue_share": rev_share,
            }
        )

    channel_items.sort(key=lambda x: x["revenue"], reverse=True)

    # Monthly trend by channel
    trend_stmt = (
        select(
            DailyCampaignMetric.metric_date,
            MarketingChannel.name.label("channel_name"),
            DailyCampaignMetric.revenue,
            DailyCampaignMetric.spend,
        )
        .join(Campaign, Campaign.id == DailyCampaignMetric.campaign_id)
        .join(MarketingChannel, MarketingChannel.id == Campaign.channel_id)
    )
    if start_date:
        trend_stmt = trend_stmt.where(DailyCampaignMetric.metric_date >= start_date)
    if end_date:
        trend_stmt = trend_stmt.where(DailyCampaignMetric.metric_date <= end_date)

    trend_rows = db.execute(trend_stmt).all()
    trend_revenue: list[dict] = []
    trend_spend: list[dict] = []
    if trend_rows:
        df = pd.DataFrame(trend_rows, columns=["metric_date", "channel_name", "revenue", "spend"])
        df["period"] = pd.to_datetime(df["metric_date"]).dt.to_period("M").astype(str)
        df["revenue"] = df["revenue"].astype(float)
        df["spend"] = df["spend"].astype(float)

        rev_pivot = df.pivot_table(index="period", columns="channel_name", values="revenue", aggfunc="sum", fill_value=0.0).sort_index()
        spend_pivot = df.pivot_table(index="period", columns="channel_name", values="spend", aggfunc="sum", fill_value=0.0).sort_index()

        for period, row in rev_pivot.iterrows():
            trend_revenue.append({"period": str(period), "values": {col: round(float(val), 2) for col, val in row.items()}})
        for period, row in spend_pivot.iterrows():
            trend_spend.append({"period": str(period), "values": {col: round(float(val), 2) for col, val in row.items()}})

    return {
        "channels": channel_items,
        "trend_revenue": trend_revenue,
        "trend_spend": trend_spend,
        "data_disclaimer": DATA_DISCLAIMER,
    }
