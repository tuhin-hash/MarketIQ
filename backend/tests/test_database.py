"""Database integrity, constraints, and normalized schema tests against PostgreSQL."""

from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.campaign import Campaign
from app.models.channel import MarketingChannel
from app.models.customer import Customer
from app.models.metric import DailyCampaignMetric
from app.models.transaction import CustomerTransaction


def test_expected_tables_exist(db_session: Session):
    inspector = inspect(db_session.bind)
    tables = set(inspector.get_table_names())
    expected = {
        "users",
        "marketing_channels",
        "campaigns",
        "daily_campaign_metrics",
        "customers",
        "customer_transactions",
        "ai_insights",
        "report_history",
    }
    assert expected.issubset(tables)


def test_seeded_volumes_meet_requirements(db_session: Session):
    assert db_session.query(MarketingChannel).count() >= 5
    assert db_session.query(Campaign).count() >= 20
    assert db_session.query(DailyCampaignMetric).count() >= 3000
    assert db_session.query(Customer).count() >= 500
    assert db_session.query(CustomerTransaction).count() >= 1500


def test_campaign_date_check_constraint(db_session: Session):
    ch = db_session.execute(select(MarketingChannel)).scalars().first()
    bad = Campaign(
        code="CMP-BAD-DATE",
        name="Invalid Dates",
        channel_id=ch.id,
        status="draft",
        budget=Decimal("1000.00"),
        target_roas=Decimal("3.00"),
        start_date=date(2026, 12, 20),
        end_date=date(2026, 12, 1),
    )
    db_session.add(bad)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()


def test_metric_funnel_check_constraint(db_session: Session):
    camp = db_session.execute(select(Campaign)).scalars().first()
    bad_metric = DailyCampaignMetric(
        campaign_id=camp.id,
        metric_date=date(2024, 1, 1),
        impressions=100,
        reach=80,
        clicks=250,  # invalid: clicks > impressions
        conversions=5,
        spend=Decimal("20.00"),
        revenue=Decimal("100.00"),
    )
    db_session.add(bad_metric)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()
