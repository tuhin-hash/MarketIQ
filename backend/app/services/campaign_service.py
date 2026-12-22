"""Campaign CRUD, KPI enrichment, filtering, and comparison service."""

from __future__ import annotations

from datetime import date
import math
import uuid

from fastapi import HTTPException, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import sanitize_text
from app.models.campaign import Campaign
from app.models.channel import MarketingChannel
from app.models.metric import DailyCampaignMetric
from app.models.user import User
from app.schemas.campaign import CampaignCreateRequest, CampaignUpdateRequest
from app.services.analytics_engine import (
    calc_conversion_rate,
    calc_cpa,
    calc_cpc,
    calc_ctr,
    calc_roas,
    classify_performance_tier,
    compute_kpi_bundle,
)


def _aggregate_metrics_by_campaign(
    db: Session,
    campaign_ids: list[int],
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict[int, dict[str, float | int]]:
    if not campaign_ids:
        return {}
    stmt = (
        select(
            DailyCampaignMetric.campaign_id,
            func.coalesce(func.sum(DailyCampaignMetric.impressions), 0).label("impressions"),
            func.coalesce(func.sum(DailyCampaignMetric.reach), 0).label("reach"),
            func.coalesce(func.sum(DailyCampaignMetric.clicks), 0).label("clicks"),
            func.coalesce(func.sum(DailyCampaignMetric.conversions), 0).label("conversions"),
            func.coalesce(func.sum(DailyCampaignMetric.spend), 0).label("spend"),
            func.coalesce(func.sum(DailyCampaignMetric.revenue), 0).label("revenue"),
        )
        .where(DailyCampaignMetric.campaign_id.in_(campaign_ids))
        .group_by(DailyCampaignMetric.campaign_id)
    )
    if start_date:
        stmt = stmt.where(DailyCampaignMetric.metric_date >= start_date)
    if end_date:
        stmt = stmt.where(DailyCampaignMetric.metric_date <= end_date)

    rows = db.execute(stmt).all()
    return {
        row.campaign_id: {
            "impressions": int(row.impressions),
            "reach": int(row.reach),
            "clicks": int(row.clicks),
            "conversions": int(row.conversions),
            "spend": float(row.spend),
            "revenue": float(row.revenue),
        }
        for row in rows
    }


def serialize_campaign(campaign: Campaign, agg: dict[str, float | int] | None = None) -> dict:
    raw = agg or {"impressions": 0, "reach": 0, "clicks": 0, "conversions": 0, "spend": 0.0, "revenue": 0.0}
    budget = float(campaign.budget)
    target_roas = float(campaign.target_roas)
    metrics = compute_kpi_bundle(
        impressions=raw["impressions"],
        reach=raw["reach"],
        clicks=raw["clicks"],
        conversions=raw["conversions"],
        spend=raw["spend"],
        revenue=raw["revenue"],
        budget=budget,
    )
    tier = classify_performance_tier(metrics["roas"], target_roas, float(metrics["spend"] or 0.0))

    return {
        "id": campaign.id,
        "code": campaign.code,
        "name": campaign.name,
        "channel_id": campaign.channel_id,
        "channel_name": campaign.channel.name if campaign.channel else "Unknown",
        "channel_slug": campaign.channel.slug if campaign.channel else "unknown",
        "channel_color": campaign.channel.brand_color if campaign.channel else "#3B82F6",
        "status": campaign.status,
        "objective": campaign.objective,
        "target_audience": campaign.target_audience,
        "region": campaign.region,
        "budget": round(budget, 2),
        "target_roas": round(target_roas, 2),
        "start_date": campaign.start_date,
        "end_date": campaign.end_date,
        "notes": campaign.notes or "",
        "created_at": campaign.created_at,
        "updated_at": campaign.updated_at,
        "performance_tier": tier,
        "metrics": metrics,
    }


def list_campaigns(
    db: Session,
    search: str | None = None,
    channel_id: int | None = None,
    status_filter: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    sort_by: str = "revenue",
    sort_dir: str = "desc",
    page: int = 1,
    page_size: int = 20,
) -> dict:
    stmt = select(Campaign).options(joinedload(Campaign.channel))
    if search:
        term = f"%{sanitize_text(search, 120)}%"
        stmt = stmt.where(
            or_(
                Campaign.name.ilike(term),
                Campaign.code.ilike(term),
                Campaign.objective.ilike(term),
                Campaign.region.ilike(term),
            )
        )
    if channel_id:
        stmt = stmt.where(Campaign.channel_id == channel_id)
    if status_filter and status_filter != "all":
        stmt = stmt.where(Campaign.status == status_filter)
    if start_date:
        stmt = stmt.where(Campaign.end_date >= start_date)
    if end_date:
        stmt = stmt.where(Campaign.start_date <= end_date)

    # Order deterministic base query before metric enrichment
    if sort_by in ("name", "budget", "start_date", "created_at", "status"):
        col = getattr(Campaign, sort_by)
        stmt = stmt.order_by(desc(col) if sort_dir == "desc" else asc(col))
    else:
        stmt = stmt.order_by(desc(Campaign.created_at))

    campaigns = db.execute(stmt).scalars().all()
    agg_map = _aggregate_metrics_by_campaign(
        db,
        [c.id for c in campaigns],
        start_date=start_date,
        end_date=end_date,
    )
    items = [serialize_campaign(c, agg_map.get(c.id)) for c in campaigns]

    metric_sort_fields = {"spend", "revenue", "impressions", "clicks", "conversions", "ctr", "cpc", "cpa", "roas", "roi", "conversion_rate"}
    if sort_by in metric_sort_fields:
        reverse = sort_dir == "desc"
        items.sort(
            key=lambda x: (
                x["metrics"].get(sort_by) is not None,
                float(x["metrics"].get(sort_by) or 0.0),
            ),
            reverse=reverse,
        )

    total = len(items)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start_idx = (safe_page - 1) * page_size
    page_items = items[start_idx : start_idx + page_size]

    return {
        "items": page_items,
        "total": total,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def get_campaign_detail(db: Session, campaign_id: int) -> dict:
    campaign = db.execute(
        select(Campaign).options(joinedload(Campaign.channel)).where(Campaign.id == campaign_id)
    ).scalar_one_or_none()
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")

    agg_map = _aggregate_metrics_by_campaign(db, [campaign.id])
    base = serialize_campaign(campaign, agg_map.get(campaign.id))

    daily_rows = db.execute(
        select(DailyCampaignMetric)
        .where(DailyCampaignMetric.campaign_id == campaign_id)
        .order_by(DailyCampaignMetric.metric_date.asc())
    ).scalars().all()

    base["daily_trend"] = [
        {
            "metric_date": row.metric_date,
            "impressions": row.impressions,
            "reach": row.reach,
            "clicks": row.clicks,
            "conversions": row.conversions,
            "spend": float(row.spend),
            "revenue": float(row.revenue),
            "ctr": calc_ctr(row.clicks, row.impressions),
            "cpc": calc_cpc(row.spend, row.clicks),
            "cpa": calc_cpa(row.spend, row.conversions),
            "conversion_rate": calc_conversion_rate(row.conversions, row.clicks),
            "roas": calc_roas(row.revenue, row.spend),
        }
        for row in daily_rows
    ]
    return base


def _generate_campaign_code(channel_slug: str) -> str:
    prefix = channel_slug.split("-")[0][:3].upper()
    return f"CMP-{prefix}-{uuid.uuid4().hex[:6].upper()}"


def create_campaign(db: Session, payload: CampaignCreateRequest, user: User | None) -> dict:
    channel = db.get(MarketingChannel, payload.channel_id)
    if not channel:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected marketing channel does not exist.")

    code = sanitize_text(payload.code, 40) if payload.code else _generate_campaign_code(channel.slug)
    if code:
        dup = db.execute(select(Campaign).where(Campaign.code == code)).scalar_one_or_none()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Campaign code '{code}' is already in use.")

    campaign = Campaign(
        code=code,
        name=sanitize_text(payload.name, 180) or payload.name,
        channel_id=channel.id,
        created_by_id=user.id if user else None,
        status=payload.status,
        objective=sanitize_text(payload.objective, 60) or "Conversions",
        target_audience=sanitize_text(payload.target_audience, 160) or "Broad Digital Buyers",
        region=sanitize_text(payload.region, 80) or "North America",
        budget=payload.budget,
        target_roas=payload.target_roas,
        start_date=payload.start_date,
        end_date=payload.end_date,
        notes=sanitize_text(payload.notes, 2000) or "",
    )
    db.add(campaign)
    db.flush()

    if any(
        [
            payload.initial_impressions > 0,
            payload.initial_clicks > 0,
            payload.initial_conversions > 0,
            payload.initial_spend > 0,
            payload.initial_revenue > 0,
        ]
    ):
        metric = DailyCampaignMetric(
            campaign_id=campaign.id,
            metric_date=payload.start_date,
            impressions=payload.initial_impressions,
            reach=int(round(payload.initial_impressions * 0.78)),
            clicks=payload.initial_clicks,
            conversions=payload.initial_conversions,
            spend=payload.initial_spend,
            revenue=payload.initial_revenue,
        )
        db.add(metric)

    db.commit()
    return get_campaign_detail(db, campaign.id)


def update_campaign(db: Session, campaign_id: int, payload: CampaignUpdateRequest) -> dict:
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "channel_id" in update_data and update_data["channel_id"] is not None:
        channel = db.get(MarketingChannel, update_data["channel_id"])
        if not channel:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected marketing channel does not exist.")

    new_start = update_data.get("start_date", campaign.start_date)
    new_end = update_data.get("end_date", campaign.end_date)
    if new_end < new_start:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="end_date must be on or after start_date.")

    for field, value in update_data.items():
        if value is None:
            continue
        if isinstance(value, str):
            limit = 2000 if field == "notes" else 180
            value = sanitize_text(value, limit)
        setattr(campaign, field, value)

    db.add(campaign)
    db.commit()
    return get_campaign_detail(db, campaign.id)


def delete_campaign(db: Session, campaign_id: int) -> None:
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")
    db.delete(campaign)
    db.commit()


def compare_campaigns(db: Session, campaign_ids: list[int]) -> dict:
    unique_ids = list(dict.fromkeys(campaign_ids))
    campaigns = db.execute(
        select(Campaign).options(joinedload(Campaign.channel)).where(Campaign.id.in_(unique_ids))
    ).scalars().all()
    if len(campaigns) < 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least 2 valid campaigns are required for comparison.")

    agg_map = _aggregate_metrics_by_campaign(db, [c.id for c in campaigns])
    items = [serialize_campaign(c, agg_map.get(c.id)) for c in campaigns]

    def _best_id(metric: str, highest: bool = True) -> int | None:
        valid = [x for x in items if x["metrics"].get(metric) is not None]
        if not valid:
            return None
        winner = max(valid, key=lambda x: x["metrics"][metric]) if highest else min(valid, key=lambda x: x["metrics"][metric])
        return winner["id"]

    return {
        "campaigns": items,
        "winner_roas_id": _best_id("roas", highest=True),
        "winner_revenue_id": _best_id("revenue", highest=True),
        "winner_ctr_id": _best_id("ctr", highest=True),
        "lowest_cpa_id": _best_id("cpa", highest=False),
    }
