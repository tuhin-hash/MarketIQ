"""Unit tests for MarketIQ marketing KPI calculations and analytics engine."""

import math
from datetime import date, timedelta

import pandas as pd
import pytest

from app.services.analytics_engine import (
    aggregate_trends,
    build_conversion_funnel,
    build_delta,
    calc_aov,
    calc_budget_utilization,
    calc_conversion_rate,
    calc_cpa,
    calc_cpc,
    calc_cpm,
    calc_ctr,
    calc_roas,
    calc_roi,
    classify_performance_tier,
    compute_kpi_bundle,
    detect_anomalies,
)


def test_exact_marketing_kpi_formulas():
    assert calc_ctr(250, 10000) == pytest.approx(2.50)
    assert calc_cpc(500, 250) == pytest.approx(2.00)
    assert calc_cpa(500, 25) == pytest.approx(20.00)
    assert calc_cpm(500, 10000) == pytest.approx(50.00)
    assert calc_conversion_rate(25, 250) == pytest.approx(10.00)
    assert calc_roas(2000, 500) == pytest.approx(4.00)
    assert calc_roi(2000, 500) == pytest.approx(300.00)
    assert calc_aov(2000, 25) == pytest.approx(80.00)
    assert calc_budget_utilization(500, 2000) == pytest.approx(25.00)


def test_division_by_zero_and_missing_values():
    assert calc_ctr(10, 0) is None
    assert calc_cpc(100, 0) is None
    assert calc_cpa(100, 0) is None
    assert calc_conversion_rate(5, 0) is None
    assert calc_roas(500, 0) is None
    assert calc_roi(500, 0) is None
    assert calc_budget_utilization(500, 0) is None
    assert calc_ctr(None, None) is None
    assert calc_roas(float("nan"), float("nan")) is None

    bundle = compute_kpi_bundle(impressions=0, clicks=0, conversions=0, spend=0, revenue=0, budget=0)
    assert bundle["ctr"] is None
    assert bundle["cpc"] is None
    assert bundle["cpa"] is None
    assert bundle["roas"] is None
    assert bundle["roi"] is None
    assert bundle["profit"] == 0.0
    for val in bundle.values():
        if isinstance(val, float):
            assert not math.isnan(val) and not math.isinf(val)


def test_negative_roi_loss_case():
    assert calc_roas(400, 1000) == pytest.approx(0.40)
    assert calc_roi(400, 1000) == pytest.approx(-60.00)


def test_performance_tier_classification():
    assert classify_performance_tier(None, 3.0, 0.0) == "no_data"
    assert classify_performance_tier(None, 3.0, 500.0) == "underperforming"
    assert classify_performance_tier(5.0, 3.0, 1000.0) == "top"
    assert classify_performance_tier(3.2, 3.0, 1000.0) == "strong"
    assert classify_performance_tier(2.4, 3.0, 1000.0) == "average"
    assert classify_performance_tier(1.2, 3.0, 1000.0) == "underperforming"


def test_delta_calculation_and_zero_baseline():
    d = build_delta(120.0, 100.0)
    assert d["change_pct"] == pytest.approx(20.0)
    d_zero = build_delta(120.0, 0.0)
    assert d_zero["change_pct"] is None


def test_aggregate_trends_daily_and_monthly():
    df = pd.DataFrame(
        [
            {"metric_date": "2026-10-01", "impressions": 1000, "reach": 800, "clicks": 50, "conversions": 5, "spend": 100.0, "revenue": 400.0},
            {"metric_date": "2026-10-15", "impressions": 2000, "reach": 1600, "clicks": 100, "conversions": 10, "spend": 200.0, "revenue": 800.0},
            {"metric_date": "2026-11-02", "impressions": 3000, "reach": 2400, "clicks": 90, "conversions": 9, "spend": 300.0, "revenue": 900.0},
        ]
    )
    monthly = aggregate_trends(df, granularity="monthly")
    assert len(monthly) == 2
    assert monthly[0]["period"] == "2026-10"
    assert monthly[0]["roas"] == pytest.approx(4.0)
    daily = aggregate_trends(df, granularity="daily")
    assert len(daily) == 3


def test_conversion_funnel():
    funnel = build_conversion_funnel(10000, 500, 25)
    assert funnel[0]["count"] == 10000
    assert funnel[1]["conversion_from_previous"] == pytest.approx(5.0)
    assert funnel[-1]["count"] == 25


def test_anomaly_detection_identifies_extreme_spike():
    base = date(2026, 11, 1)
    rows = []
    for i in range(30):
        spend = 100.0 if i != 28 else 950.0
        rows.append(
            {
                "metric_date": base + timedelta(days=i),
                "campaign_id": 1,
                "campaign_name": "Test Search",
                "channel_name": "Google Ads",
                "impressions": 10000,
                "clicks": 300,
                "conversions": 15,
                "spend": spend,
                "revenue": 450.0,
            }
        )
    anomalies = detect_anomalies(pd.DataFrame(rows), z_threshold=2.4, limit=5)
    assert any(a["metric"] == "SPEND" and a["direction"] == "spike" for a in anomalies)
