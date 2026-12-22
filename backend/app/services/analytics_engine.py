"""Pure marketing analytics calculations powered by Pandas and NumPy.

All ratio metrics explicitly guard against division by zero and missing values,
returning ``None`` when mathematically undefined instead of ``NaN`` or ``inf``.
"""

from __future__ import annotations

from datetime import date
import math
from typing import Any

import numpy as np
import pandas as pd

DATA_DISCLAIMER = (
    "All metrics displayed in MarketIQ are computed from synthetic demonstration records "
    "stored in PostgreSQL. No live Google Ads, Meta Ads, or LinkedIn Ads API connections are active."
)

FORMULA_REFERENCE: list[dict[str, str]] = [
    {"metric": "CTR", "name": "Click-Through Rate", "formula": "(Clicks / Impressions) × 100", "unit": "%"},
    {"metric": "CPC", "name": "Cost Per Click", "formula": "Advertising Spend / Clicks", "unit": "currency"},
    {"metric": "CPA", "name": "Cost Per Acquisition", "formula": "Advertising Spend / Conversions", "unit": "currency"},
    {"metric": "CPM", "name": "Cost Per Mille", "formula": "(Advertising Spend / Impressions) × 1000", "unit": "currency"},
    {"metric": "CVR", "name": "Conversion Rate", "formula": "(Conversions / Clicks) × 100", "unit": "%"},
    {"metric": "ROAS", "name": "Return on Ad Spend", "formula": "Revenue / Advertising Spend", "unit": "x"},
    {"metric": "ROI", "name": "Return on Investment", "formula": "((Revenue - Advertising Spend) / Advertising Spend) × 100", "unit": "%"},
    {"metric": "AOV", "name": "Average Order Value", "formula": "Revenue / Conversions", "unit": "currency"},
    {"metric": "Util", "name": "Budget Utilisation", "formula": "(Advertising Spend / Budget) × 100", "unit": "%"},
]


def _to_clean_float(value: Any) -> float:
    if value is None:
        return 0.0
    try:
        num = float(value)
    except (TypeError, ValueError):
        return 0.0
    if math.isnan(num) or math.isinf(num):
        return 0.0
    return num


def safe_div(numerator: Any, denominator: Any, multiplier: float = 1.0, decimals: int = 2) -> float | None:
    """Safely divide two numbers, returning None for zero/missing denominators."""
    den = _to_clean_float(denominator)
    if den <= 0.0:
        return None
    num = _to_clean_float(numerator)
    result = (num / den) * multiplier
    if math.isnan(result) or math.isinf(result):
        return None
    return round(result, decimals)


def calc_ctr(clicks: Any, impressions: Any) -> float | None:
    return safe_div(clicks, impressions, multiplier=100.0, decimals=2)


def calc_cpc(spend: Any, clicks: Any) -> float | None:
    return safe_div(spend, clicks, decimals=2)


def calc_cpa(spend: Any, conversions: Any) -> float | None:
    return safe_div(spend, conversions, decimals=2)


def calc_cpm(spend: Any, impressions: Any) -> float | None:
    return safe_div(spend, impressions, multiplier=1000.0, decimals=2)


def calc_conversion_rate(conversions: Any, clicks: Any) -> float | None:
    return safe_div(conversions, clicks, multiplier=100.0, decimals=2)


def calc_roas(revenue: Any, spend: Any) -> float | None:
    return safe_div(revenue, spend, decimals=2)


def calc_roi(revenue: Any, spend: Any) -> float | None:
    s = _to_clean_float(spend)
    if s <= 0.0:
        return None
    r = _to_clean_float(revenue)
    return round(((r - s) / s) * 100.0, 2)


def calc_aov(revenue: Any, conversions: Any) -> float | None:
    return safe_div(revenue, conversions, decimals=2)


def calc_budget_utilization(spend: Any, budget: Any) -> float | None:
    return safe_div(spend, budget, multiplier=100.0, decimals=2)


def compute_kpi_bundle(
    impressions: Any,
    clicks: Any,
    conversions: Any,
    spend: Any,
    revenue: Any,
    budget: Any = 0.0,
    reach: Any = 0,
) -> dict[str, int | float | None]:
    """Compute a complete, division-safe dictionary of marketing KPIs."""
    imp = int(max(0, round(_to_clean_float(impressions))))
    clk = int(max(0, round(_to_clean_float(clicks))))
    conv = int(max(0, round(_to_clean_float(conversions))))
    rch = int(max(0, round(_to_clean_float(reach))))
    sp = round(max(0.0, _to_clean_float(spend)), 2)
    rev = round(max(0.0, _to_clean_float(revenue)), 2)
    bud = round(max(0.0, _to_clean_float(budget)), 2)

    return {
        "impressions": imp,
        "reach": rch,
        "clicks": clk,
        "conversions": conv,
        "spend": sp,
        "revenue": rev,
        "profit": round(rev - sp, 2),
        "ctr": calc_ctr(clk, imp),
        "cpc": calc_cpc(sp, clk),
        "cpa": calc_cpa(sp, conv),
        "cpm": calc_cpm(sp, imp),
        "conversion_rate": calc_conversion_rate(conv, clk),
        "roas": calc_roas(rev, sp),
        "roi": calc_roi(rev, sp),
        "aov": calc_aov(rev, conv),
        "budget_utilization": calc_budget_utilization(sp, bud),
    }


def classify_performance_tier(roas: float | None, target_roas: float, spend: float) -> str:
    """Classify campaign performance relative to target ROAS."""
    if spend <= 0:
        return "no_data"
    if roas is None:
        return "underperforming"
    baseline = max(target_roas, 1.0)
    ratio = roas / baseline
    if ratio >= 1.35:
        return "top"
    if ratio >= 1.0:
        return "strong"
    if ratio >= 0.72:
        return "average"
    return "underperforming"


def build_delta(current: float | None, previous: float | None) -> dict[str, float | None]:
    """Compute period-over-period percentage change safely."""
    if current is None:
        return {"value": None, "previous_value": previous, "change_pct": None}
    if previous is None or previous == 0:
        return {"value": round(current, 2), "previous_value": previous, "change_pct": None}
    pct = ((current - previous) / abs(previous)) * 100.0
    if math.isnan(pct) or math.isinf(pct):
        return {"value": round(current, 2), "previous_value": round(previous, 2), "change_pct": None}
    return {
        "value": round(current, 2),
        "previous_value": round(previous, 2),
        "change_pct": round(pct, 1),
    }


def aggregate_trends(df: pd.DataFrame, granularity: str = "daily") -> list[dict[str, Any]]:
    """Aggregate daily metric rows into daily or monthly KPI trend points."""
    if df.empty:
        return []

    work = df.copy()
    work["metric_date"] = pd.to_datetime(work["metric_date"])
    if granularity == "monthly":
        work["period"] = work["metric_date"].dt.to_period("M").astype(str)
    elif granularity == "weekly":
        work["period"] = work["metric_date"].dt.to_period("W").apply(lambda p: p.start_time.strftime("%Y-%m-%d"))
    else:
        work["period"] = work["metric_date"].dt.strftime("%Y-%m-%d")

    grouped = (
        work.groupby("period", as_index=False)[["impressions", "reach", "clicks", "conversions", "spend", "revenue"]]
        .sum()
        .sort_values("period")
    )

    points: list[dict[str, Any]] = []
    for row in grouped.itertuples(index=False):
        bundle = compute_kpi_bundle(
            impressions=row.impressions,
            clicks=row.clicks,
            conversions=row.conversions,
            spend=row.spend,
            revenue=row.revenue,
            reach=row.reach,
        )
        points.append({"period": row.period, **bundle})
    return points


def build_conversion_funnel(impressions: int, clicks: int, conversions: int) -> list[dict[str, Any]]:
    """Build a standard 3-stage digital advertising conversion funnel."""
    engaged_estimate = int(round(clicks * 0.62)) if clicks > 0 else 0
    stages = [
        ("Impressions", impressions, impressions),
        ("Clicks", clicks, impressions),
        ("Engaged Sessions (est.)", engaged_estimate, clicks),
        ("Conversions", conversions, engaged_estimate if engaged_estimate > 0 else clicks),
    ]
    result: list[dict[str, Any]] = []
    for idx, (label, count, prev) in enumerate(stages):
        result.append(
            {
                "stage": label,
                "count": int(max(0, count)),
                "conversion_from_previous": 100.0 if idx == 0 and count > 0 else calc_ctr(count, prev),
                "share_of_top": calc_ctr(count, impressions) if impressions > 0 else None,
            }
        )
    return result


def detect_anomalies(df: pd.DataFrame, z_threshold: float = 2.4, limit: int = 12) -> list[dict[str, Any]]:
    """Detect unusual daily spikes/drops in spend, CTR, CPA, and ROAS using z-scores."""
    if df.empty or len(df) < 14:
        return []

    work = df.copy()
    work["metric_date"] = pd.to_datetime(work["metric_date"])
    work["ctr"] = np.where(work["impressions"] > 0, (work["clicks"] / work["impressions"]) * 100.0, np.nan)
    work["roas"] = np.where(work["spend"] > 0, work["revenue"] / work["spend"], np.nan)
    work["cpa"] = np.where(work["conversions"] > 0, work["spend"] / work["conversions"], np.nan)

    findings: list[dict[str, Any]] = []
    for campaign_id, grp in work.groupby("campaign_id"):
        if len(grp) < 14:
            continue
        grp = grp.sort_values("metric_date")
        campaign_name = str(grp["campaign_name"].iloc[0])
        channel_name = str(grp["channel_name"].iloc[0])

        for metric_col in ("roas", "ctr", "cpa", "spend"):
            series = pd.to_numeric(grp[metric_col], errors="coerce").dropna()
            if len(series) < 14:
                continue
            mean = float(series.mean())
            std = float(series.std(ddof=0))
            if std <= 1e-6:
                continue
            # Inspect the latest 21 days for operationally relevant anomalies
            recent = grp.tail(21)
            for row in recent.itertuples(index=False):
                raw_val = getattr(row, metric_col)
                if raw_val is None or (isinstance(raw_val, float) and math.isnan(raw_val)):
                    continue
                val = float(raw_val)
                z = (val - mean) / std
                if abs(z) >= z_threshold:
                    findings.append(
                        {
                            "metric_date": row.metric_date.date(),
                            "campaign_id": int(campaign_id),
                            "campaign_name": campaign_name,
                            "channel_name": channel_name,
                            "metric": metric_col.upper(),
                            "value": round(val, 2),
                            "baseline_mean": round(mean, 2),
                            "z_score": round(z, 2),
                            "direction": "spike" if z > 0 else "drop",
                        }
                    )

    findings.sort(key=lambda item: (abs(item["z_score"]), item["metric_date"]), reverse=True)
    return findings[:limit]


def resolve_date_range(
    start_date: date | None,
    end_date: date | None,
    min_date: date | None,
    max_date: date | None,
) -> tuple[date | None, date | None]:
    """Clamp optional requested dates against available data bounds."""
    resolved_start = start_date or min_date
    resolved_end = end_date or max_date
    if resolved_start and resolved_end and resolved_start > resolved_end:
        resolved_start, resolved_end = resolved_end, resolved_start
    return resolved_start, resolved_end
