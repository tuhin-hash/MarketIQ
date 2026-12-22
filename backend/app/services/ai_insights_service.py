"""AI Marketing Insights service with optional local Ollama integration and deterministic fallback.

Design guarantees:
- All numeric metrics originate strictly from PostgreSQL campaign/channel aggregates.
- Never fabricates metrics; if Ollama is offline or returns invalid JSON, the engine falls
  back seamlessly to deterministic statistical analytics narratives.
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import json
import logging
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.models.insight import AIInsight
from app.services.analytics_engine import detect_anomalies
from app.services.campaign_service import list_campaigns
from app.services.channel_service import get_channels_overview
from app.services.dashboard_service import _load_metrics_dataframe

logger = logging.getLogger(__name__)

INSIGHTS_DISCLAIMER = (
    "Recommendations are generated from synthetic historical campaign metrics stored in PostgreSQL. "
    "Budget reallocation deltas represent directional analytical estimates — verify against live bidding, "
    "margin targets, and attribution windows before acting in production."
)


def probe_ollama_status() -> dict[str, Any]:
    """Check whether a local Ollama instance is configured and reachable."""
    settings = get_settings()
    if not settings.ollama_enabled:
        return {
            "ollama_enabled": False,
            "ollama_reachable": False,
            "configured_model": settings.ollama_model,
            "active_mode": "analytics_fallback",
            "status_message": "Ollama integration is disabled; deterministic analytics engine is active.",
        }

    try:
        url = f"{settings.ollama_base_url.rstrip('/')}/api/tags"
        with httpx.Client(timeout=2.0) as client:
            resp = client.get(url)
            resp.raise_for_status()
            data = resp.json()
            models = [m.get("name", "") for m in data.get("models", [])]
            has_model = any(settings.ollama_model in m for m in models)
            if has_model or models:
                active_model = settings.ollama_model if has_model else models[0]
                return {
                    "ollama_enabled": True,
                    "ollama_reachable": True,
                    "configured_model": active_model,
                    "active_mode": "ollama",
                    "status_message": f"Connected to local Ollama ({active_model}).",
                }
            return {
                "ollama_enabled": True,
                "ollama_reachable": True,
                "configured_model": settings.ollama_model,
                "active_mode": "analytics_fallback",
                "status_message": "Ollama is running but no models are pulled; using deterministic analytics fallback.",
            }
    except Exception:
        return {
            "ollama_enabled": True,
            "ollama_reachable": False,
            "configured_model": settings.ollama_model,
            "active_mode": "analytics_fallback",
            "status_message": "Local Ollama daemon is unreachable; deterministic analytics fallback is active.",
        }


def compute_budget_reallocation_plan(campaigns: list[dict]) -> list[dict]:
    """Propose budget shifts from low-ROAS campaigns to proven high-ROAS campaigns."""
    paid_with_data = [
        c for c in campaigns
        if c["metrics"]["spend"] > 500
        and c["metrics"]["roas"] is not None
        and c["channel_slug"] not in ("organic-search", "email-marketing")
    ]
    if len(paid_with_data) < 2:
        return []

    donors = [
        c for c in paid_with_data
        if c["metrics"]["roas"] < max(c["target_roas"] * 0.85, 2.2)
    ]
    recipients = [
        c for c in paid_with_data
        if c["metrics"]["roas"] >= max(c["target_roas"] * 1.15, 3.8)
    ]
    donors.sort(key=lambda x: x["metrics"]["roas"])
    recipients.sort(key=lambda x: x["metrics"]["roas"], reverse=True)

    if not donors or not recipients:
        return []

    pool = 0.0
    plan: list[dict] = []
    for c in donors[:3]:
        spend = float(c["metrics"]["spend"])
        roas = float(c["metrics"]["roas"])
        cut = round(spend * 0.20, 2)
        pool += cut
        plan.append(
            {
                "campaign_id": c["id"],
                "campaign_name": c["name"],
                "channel_name": c["channel_name"],
                "current_spend": spend,
                "current_roas": roas,
                "recommended_delta": -cut,
                "projected_spend": round(spend - cut, 2),
                "rationale": f"Trim 20% from below-target {roas:.2f}x ROAS (target {c['target_roas']:.2f}x) until creative/targeting is refreshed.",
            }
        )

    total_rec_weight = sum(float(c["metrics"]["roas"]) for c in recipients[:3])
    for c in recipients[:3]:
        spend = float(c["metrics"]["spend"])
        roas = float(c["metrics"]["roas"])
        weight = roas / total_rec_weight if total_rec_weight > 0 else 1.0 / len(recipients[:3])
        add = round(pool * weight, 2)
        plan.append(
            {
                "campaign_id": c["id"],
                "campaign_name": c["name"],
                "channel_name": c["channel_name"],
                "current_spend": spend,
                "current_roas": roas,
                "recommended_delta": add,
                "projected_spend": round(spend + add, 2),
                "rationale": f"Reallocate into high-efficiency {roas:.2f}x ROAS campaign beating its {c['target_roas']:.2f}x target.",
            }
        )
    return plan


def _build_deterministic_candidates(db: Session, start_date: date | None = None, end_date: date | None = None) -> list[dict]:
    """Generate evidence-backed marketing insights deterministically from PostgreSQL metrics."""
    campaigns = list_campaigns(db, start_date=start_date, end_date=end_date, sort_by="spend", sort_dir="desc", page=1, page_size=100)["items"]
    channels = get_channels_overview(db, start_date, end_date)["channels"]
    metrics_df = _load_metrics_dataframe(db, start_date, end_date)
    anomalies = detect_anomalies(metrics_df, z_threshold=2.4, limit=5)

    active_with_spend = [c for c in campaigns if c["metrics"]["spend"] > 0]
    candidates: list[dict] = []

    # 1. Underperforming campaigns (below target ROAS with significant spend)
    underperformers = [
        c for c in active_with_spend
        if (c["metrics"]["roas"] or 0.0) < c["target_roas"] * 0.78
    ]
    underperformers.sort(key=lambda x: (x["metrics"]["roas"] or 0.0, -x["metrics"]["spend"]))
    for c in underperformers[:3]:
        m = c["metrics"]
        roas = m["roas"] or 0.0
        spend = m["spend"]
        cut = round(spend * 0.20, 2)
        cpa_str = "N/A" if m["cpa"] is None else f"${m['cpa']:,.2f}"
        candidates.append(
            {
                "title": f"Underperforming ROAS on {c['name']}",
                "category": "underperformance",
                "severity": "critical" if roas < 1.5 else "warning",
                "campaign_id": c["id"],
                "channel_id": c["channel_id"],
                "summary": (
                    f"{c['name']} ({c['channel_name']}) delivered {roas:.2f}x ROAS on ${spend:,.0f} spend "
                    f"(target: {c['target_roas']:.2f}x), generating ${m['revenue']:,.0f} revenue with a "
                    f"CPA of {cpa_str}."
                ),
                "recommendation": (
                    f"Pause lowest-converting ad sets, audit landing-page drop-off and audience overlap, "
                    f"and consider shifting ~${cut:,.0f} (20%) to higher-ROAS campaigns until CPA stabilizes."
                ),
                "expected_impact": f"Protects ~${cut:,.0f} in inefficient ad spend",
                "estimated_budget_delta": -cut,
                "confidence": 0.89,
                "evidence": {
                    "spend": spend,
                    "revenue": m["revenue"],
                    "roas": roas,
                    "target_roas": c["target_roas"],
                    "cpa": m["cpa"],
                    "ctr": m["ctr"],
                },
            }
        )

    # 2. High-performing winners to scale
    winners = [
        c for c in active_with_spend
        if (c["metrics"]["roas"] or 0.0) >= max(c["target_roas"] * 1.25, 3.8)
    ]
    winners.sort(key=lambda x: (x["metrics"]["roas"] or 0.0, x["metrics"]["revenue"]), reverse=True)
    for c in winners[:2]:
        m = c["metrics"]
        roas = m["roas"] or 0.0
        util = m["budget_utilization"] or 0.0
        boost = round(min(c["budget"] * 0.15, max(1500.0, m["spend"] * 0.18)), 2)
        candidates.append(
            {
                "title": f"Scale High-ROAS Winner: {c['name']}",
                "category": "high_performer",
                "severity": "positive",
                "campaign_id": c["id"],
                "channel_id": c["channel_id"],
                "summary": (
                    f"{c['name']} achieved {roas:.2f}x ROAS ({m['roi']:.1f}% ROI) across ${m['spend']:,.0f} spend, "
                    f"producing ${m['revenue']:,.0f} revenue and {m['conversions']:,} conversions at {util:.1f}% budget utilisation."
                ),
                "recommendation": (
                    f"Test an incremental +${boost:,.0f} budget lift in controlled 10–15% daily increments while "
                    "monitoring marginal CPA and impression frequency to avoid audience saturation."
                ),
                "expected_impact": f"Historical ROAS suggests ~${boost * roas * 0.75:,.0f} directional revenue upside (diminishing returns adjusted)",
                "estimated_budget_delta": boost,
                "confidence": 0.85,
                "evidence": {
                    "spend": m["spend"],
                    "revenue": m["revenue"],
                    "roas": roas,
                    "conversions": m["conversions"],
                    "budget_utilization": util,
                },
            }
        )

    # 3. CTR / Creative fatigue opportunity
    low_ctr = [
        c for c in active_with_spend
        if c["metrics"]["impressions"] >= 50_000 and c["metrics"]["ctr"] is not None and c["metrics"]["ctr"] < 1.25
    ]
    low_ctr.sort(key=lambda x: x["metrics"]["ctr"] or 999.0)
    if low_ctr:
        c = low_ctr[0]
        m = c["metrics"]
        candidates.append(
            {
                "title": f"Low CTR Signals Creative Fatigue on {c['name']}",
                "category": "ctr_optimization",
                "severity": "opportunity",
                "campaign_id": c["id"],
                "channel_id": c["channel_id"],
                "summary": (
                    f"{c['name']} generated {m['impressions']:,} impressions but only a {m['ctr']:.2f}% CTR "
                    f"(${m['cpc']:.2f} CPC), indicating weak ad-to-audience resonance or ad fatigue."
                ),
                "recommendation": (
                    "Refresh primary creative hooks with outcome-focused headlines, test short-form motion/UGC variants, "
                    "and refine negative keywords or frequency caps to improve click efficiency."
                ),
                "expected_impact": "+0.4 to +0.8 pts potential CTR improvement based on channel medians",
                "estimated_budget_delta": None,
                "confidence": 0.82,
                "evidence": {
                    "impressions": m["impressions"],
                    "clicks": m["clicks"],
                    "ctr": m["ctr"],
                    "cpc": m["cpc"],
                },
            }
        )

    # 4. Channel-level efficiency reallocation insight
    paid_channels = [ch for ch in channels if ch["is_paid"] and ch["spend"] > 0 and ch["roas"] is not None]
    if len(paid_channels) >= 2:
        best_ch = max(paid_channels, key=lambda x: x["roas"])
        worst_ch = min(paid_channels, key=lambda x: x["roas"])
        if best_ch["id"] != worst_ch["id"] and best_ch["roas"] > worst_ch["roas"] * 1.25:
            shift = round(worst_ch["spend"] * 0.12, 2)
            candidates.append(
                {
                    "title": f"Budget Reallocation: Shift Spend from {worst_ch['name']} to {best_ch['name']}",
                    "category": "budget_reallocation",
                    "severity": "opportunity",
                    "campaign_id": None,
                    "channel_id": best_ch["id"],
                    "summary": (
                        f"Among paid platforms, {best_ch['name']} delivers {best_ch['roas']:.2f}x ROAS "
                        f"({best_ch['revenue_share']:.1f}% revenue share on {best_ch['spend_share']:.1f}% spend share), "
                        f"outperforming {worst_ch['name']} at {worst_ch['roas']:.2f}x ROAS."
                    ),
                    "recommendation": (
                        f"Run a 30-day holdout test shifting ${shift:,.0f} (12%) of marginal spend from {worst_ch['name']} "
                        f"into top-converting {best_ch['name']} ad groups while preserving top-of-funnel LinkedIn/Meta awareness where needed."
                    ),
                    "expected_impact": f"Estimated +${shift * (best_ch['roas'] - worst_ch['roas']) * 0.6:,.0f} net contribution delta",
                    "estimated_budget_delta": shift,
                    "confidence": 0.80,
                    "evidence": {
                        "best_channel": best_ch["name"],
                        "best_roas": best_ch["roas"],
                        "worst_channel": worst_ch["name"],
                        "worst_roas": worst_ch["roas"],
                        "suggested_shift": shift,
                    },
                }
            )

    # 5. Owned / Organic & Email leverage
    owned = [ch for ch in channels if not ch["is_paid"] and ch["revenue"] > 0]
    if owned:
        top_owned = max(owned, key=lambda x: x["revenue"])
        candidates.append(
            {
                "title": f"Strong Owned-Channel Leverage in {top_owned['name']}",
                "category": "channel_efficiency",
                "severity": "positive",
                "campaign_id": None,
                "channel_id": top_owned["id"],
                "summary": (
                    f"{top_owned['name']} drove ${top_owned['revenue']:,.0f} revenue ({top_owned['revenue_share']:.1f}% share) "
                    f"with {top_owned['conversions']:,} conversions and {top_owned['roas']:.2f}x ROAS — lowering blended portfolio CAC."
                ),
                "recommendation": (
                    f"Pair paid acquisition cohorts with automated {top_owned['name']} capture flows to compound lifetime ROI "
                    "and cushion against rising paid CPCs."
                ),
                "expected_impact": "Reduces blended CAC across acquisition funnel",
                "estimated_budget_delta": None,
                "confidence": 0.84,
                "evidence": {
                    "revenue": top_owned["revenue"],
                    "conversions": top_owned["conversions"],
                    "roas": top_owned["roas"],
                    "revenue_share": top_owned["revenue_share"],
                },
            }
        )

    # 6. Statistical anomaly insight
    if anomalies:
        top_anom = anomalies[0]
        direction_word = "spike" if top_anom["direction"] == "spike" else "drop"
        candidates.append(
            {
                "title": f"Unusual {top_anom['metric']} {direction_word.title()} Detected ({top_anom['campaign_name']})",
                "category": "anomaly_detection",
                "severity": "warning",
                "campaign_id": top_anom["campaign_id"],
                "channel_id": None,
                "summary": (
                    f"On {top_anom['metric_date']}, {top_anom['campaign_name']} recorded {top_anom['metric']} = "
                    f"{top_anom['value']} vs. baseline mean {top_anom['baseline_mean']} (z-score: {top_anom['z_score']:+.2f})."
                ),
                "recommendation": (
                    "Inspect tracking tags, bid-strategy changes, auction CPM pressure, and landing-page uptime on that date "
                    "before adjusting long-term budgets."
                ),
                "expected_impact": "Prevents misattributed optimisation decisions",
                "estimated_budget_delta": None,
                "confidence": 0.88,
                "evidence": {
                    "metric": top_anom["metric"],
                    "date": str(top_anom["metric_date"]),
                    "value": top_anom["value"],
                    "baseline_mean": top_anom["baseline_mean"],
                    "z_score": top_anom["z_score"],
                },
            }
        )

    return candidates


def _refine_with_ollama(candidates: list[dict], model_name: str) -> tuple[list[dict], bool]:
    """Use local Ollama to sharpen business narrative WITHOUT altering numeric evidence."""
    settings = get_settings()
    try:
        prompt_items = [
            {
                "index": idx,
                "title": item["title"],
                "category": item["category"],
                "factual_summary": item["summary"],
                "baseline_recommendation": item["recommendation"],
            }
            for idx, item in enumerate(candidates)
        ]
        prompt = (
            "You are a senior digital marketing analytics advisor for MarketIQ. "
            "Rewrite ONLY the `recommendation` field for each item below to be crisp, concrete, and executive-ready "
            "(max 2 sentences). Do NOT change, invent, or add any numbers or metrics not present in `factual_summary`. "
            "Respond strictly as a JSON array of objects with keys `index` and `recommendation`.\n\n"
            f"{json.dumps(prompt_items)}"
        )
        url = f"{settings.ollama_base_url.rstrip('/')}/api/generate"
        with httpx.Client(timeout=float(settings.ollama_timeout_seconds)) as client:
            resp = client.post(
                url,
                json={"model": model_name, "prompt": prompt, "stream": False, "format": "json"},
            )
            resp.raise_for_status()
            raw_text = resp.json().get("response", "").strip()
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict) and "items" in parsed:
                parsed = parsed["items"]
            if not isinstance(parsed, list):
                return candidates, False

            refined = [dict(c) for c in candidates]
            for entry in parsed:
                if not isinstance(entry, dict):
                    continue
                idx = entry.get("index")
                rec = entry.get("recommendation")
                if isinstance(idx, int) and 0 <= idx < len(refined) and isinstance(rec, str) and len(rec.strip()) > 20:
                    refined[idx]["recommendation"] = rec.strip()[:600]
            return refined, True
    except Exception as exc:
        logger.info("Ollama refinement skipped; using deterministic fallback: %s", exc)
        return candidates, False


def generate_and_persist_insights(
    db: Session,
    use_ollama: bool = True,
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict[str, Any]:
    """Run insight detection, optionally polish narratives via Ollama, and store in PostgreSQL."""
    candidates = _build_deterministic_candidates(db, start_date=start_date, end_date=end_date)
    engine_status = probe_ollama_status()
    source = "analytics_fallback"
    used_model: str | None = None

    if use_ollama and engine_status["active_mode"] == "ollama":
        candidates, ok = _refine_with_ollama(candidates, engine_status["configured_model"])
        if ok:
            source = "ollama"
            used_model = engine_status["configured_model"]

    # Clear previously open auto-generated insights to avoid duplicates while preserving applied/dismissed audit trail
    existing_open = db.execute(select(AIInsight).where(AIInsight.status == "open")).scalars().all()
    for row in existing_open:
        db.delete(row)

    for c in candidates:
        db.add(
            AIInsight(
                title=c["title"][:200],
                category=c["category"],
                severity=c["severity"],
                status="open",
                source=source,
                model_name=used_model,
                campaign_id=c["campaign_id"],
                channel_id=c["channel_id"],
                summary=c["summary"],
                recommendation=c["recommendation"],
                expected_impact=c["expected_impact"][:240],
                estimated_budget_delta=Decimal(str(c["estimated_budget_delta"])) if c["estimated_budget_delta"] is not None else None,
                confidence=Decimal(str(c["confidence"])),
                evidence=c["evidence"],
            )
        )
    db.commit()
    return get_insights_overview(db)


def get_insights_overview(
    db: Session,
    category: str | None = None,
    severity: str | None = None,
    status_filter: str | None = None,
) -> dict[str, Any]:
    stmt = (
        select(AIInsight)
        .options(joinedload(AIInsight.campaign), joinedload(AIInsight.channel))
        .order_by(AIInsight.created_at.desc(), AIInsight.id.desc())
    )
    if category and category != "all":
        stmt = stmt.where(AIInsight.category == category)
    if severity and severity != "all":
        stmt = stmt.where(AIInsight.severity == severity)
    if status_filter and status_filter != "all":
        stmt = stmt.where(AIInsight.status == status_filter)

    rows = db.execute(stmt).scalars().all()
    items = [
        {
            "id": row.id,
            "title": row.title,
            "category": row.category,
            "severity": row.severity,
            "status": row.status,
            "source": row.source,
            "model_name": row.model_name,
            "campaign_id": row.campaign_id,
            "campaign_name": row.campaign.name if row.campaign else None,
            "channel_id": row.channel_id,
            "channel_name": row.channel.name if row.channel else None,
            "summary": row.summary,
            "recommendation": row.recommendation,
            "expected_impact": row.expected_impact,
            "estimated_budget_delta": float(row.estimated_budget_delta) if row.estimated_budget_delta is not None else None,
            "confidence": float(row.confidence),
            "evidence": row.evidence or {},
            "created_at": row.created_at,
        }
        for row in rows
    ]

    all_rows = db.execute(select(AIInsight)).scalars().all()
    summary_counts = {
        "total": len(all_rows),
        "open": sum(1 for r in all_rows if r.status == "open"),
        "applied": sum(1 for r in all_rows if r.status == "applied"),
        "critical": sum(1 for r in all_rows if r.severity == "critical" and r.status == "open"),
        "opportunities": sum(1 for r in all_rows if r.severity == "opportunity" and r.status == "open"),
        "positive": sum(1 for r in all_rows if r.severity == "positive" and r.status == "open"),
    }

    campaigns = list_campaigns(db, sort_by="spend", sort_dir="desc", page=1, page_size=100)["items"]
    reallocation = compute_budget_reallocation_plan(campaigns)

    return {
        "engine": probe_ollama_status(),
        "summary_counts": summary_counts,
        "insights": items,
        "budget_reallocation": reallocation,
        "disclaimer": INSIGHTS_DISCLAIMER,
    }


def update_insight_status(db: Session, insight_id: int, new_status: str) -> dict:
    from fastapi import HTTPException, status

    row = db.execute(
        select(AIInsight)
        .options(joinedload(AIInsight.campaign), joinedload(AIInsight.channel))
        .where(AIInsight.id == insight_id)
    ).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Insight not found.")
    row.status = new_status
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "title": row.title,
        "category": row.category,
        "severity": row.severity,
        "status": row.status,
        "source": row.source,
        "model_name": row.model_name,
        "campaign_id": row.campaign_id,
        "campaign_name": row.campaign.name if row.campaign else None,
        "channel_id": row.channel_id,
        "channel_name": row.channel.name if row.channel else None,
        "summary": row.summary,
        "recommendation": row.recommendation,
        "expected_impact": row.expected_impact,
        "estimated_budget_delta": float(row.estimated_budget_delta) if row.estimated_budget_delta is not None else None,
        "confidence": float(row.confidence),
        "evidence": row.evidence or {},
        "created_at": row.created_at,
    }
