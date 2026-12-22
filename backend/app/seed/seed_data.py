"""Seed realistic, internally consistent synthetic marketing data into PostgreSQL.

Creates:
- Demo analyst user (credentials loaded from `.env`)
- 5 marketing channels (Google Ads, Meta Ads, LinkedIn Ads, Organic Search, Email Marketing)
- 24 diverse campaigns across 7 months (~210 days) ending on the current date
- Daily campaign performance metrics with realistic seasonality & planted anomalies
- 600 synthetic customer records with loyalty tiers & acquisition channels
- ~2,600+ customer transaction histories structured into distinct RFM cohorts
- Initial AI insights (computed deterministically from PostgreSQL metrics)
- 2 initial ReportHistory entries

Safe to run repeatedly: skips entities that already exist.
"""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
import logging
import math
import random

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.campaign import Campaign
from app.models.channel import MarketingChannel
from app.models.customer import Customer
from app.models.insight import AIInsight
from app.models.metric import DailyCampaignMetric
from app.models.report import ReportHistory
from app.models.transaction import CustomerTransaction
from app.models.user import User, default_user_preferences
from app.services.ai_insights_service import generate_and_persist_insights

logger = logging.getLogger("marketiq.seed")

CHANNELS_SPEC = [
    {
        "slug": "google-ads",
        "name": "Google Ads",
        "category": "paid",
        "description": "High-intent Search, Performance Max, and Shopping campaigns capturing active demand.",
        "brand_color": "#3B82F6",
        "is_paid": True,
    },
    {
        "slug": "meta-ads",
        "name": "Meta Ads",
        "category": "paid",
        "description": "Full-funnel Instagram & Facebook Reels, Carousel, and Dynamic Retargeting ads.",
        "brand_color": "#8B5CF6",
        "is_paid": True,
    },
    {
        "slug": "linkedin-ads",
        "name": "LinkedIn Ads",
        "category": "paid",
        "description": "Account-based B2B Sponsored Content and Lead Gen Forms targeting decision makers.",
        "brand_color": "#0EA5E9",
        "is_paid": True,
    },
    {
        "slug": "organic-search",
        "name": "Organic Search",
        "category": "organic",
        "description": "Compounding SEO traffic driven by product comparisons, technical guides, and blog content.",
        "brand_color": "#10B981",
        "is_paid": False,
    },
    {
        "slug": "email-marketing",
        "name": "Email Marketing",
        "category": "owned",
        "description": "Lifecycle automations, cart-recovery sequences, newsletter drops, and VIP win-back flows.",
        "brand_color": "#F59E0B",
        "is_paid": False,
    },
]

# (code, name, channel_slug, status, objective, region, audience, budget, target_roas, days_start_offset, days_end_offset, daily_imp, ctr_base, cpc_base, cvr_base, aov_base, is_weekday_skew)
# Calibrated to realistic digital marketing benchmarks:
# Paid Search ~3.8-4.8x, Paid Social ~3.0-4.0x, LinkedIn B2B ~2.2-3.4x, Organic ~8-11x, Email ~11-16x (blended ~4.5-5.3x),
# with clear underperformers (1.1x-1.8x) so AI insights surface genuine critical alerts.
CAMPAIGNS_SPEC = [
    # Google Ads (6)
    ("CMP-GOO-101", "Search — High-Intent Brand Terms", "google-ads", "active", "Conversions", "North America", "Branded Searchers", 95000, 4.5, 209, 0, 14000, 0.062, 0.96, 0.061, 108, False),
    ("CMP-GOO-102", "PMax — Core E-Commerce Catalog", "google-ads", "active", "Sales", "North America", "In-Market Shoppers", 155000, 3.8, 209, 0, 44000, 0.022, 0.64, 0.028, 96, False),
    ("CMP-GOO-103", "Search — Non-Brand Generic Terms", "google-ads", "active", "Conversions", "Europe", "Category Researchers", 130000, 3.0, 209, 0, 22000, 0.017, 1.48, 0.022, 95, False),
    ("CMP-GOO-104", "Shopping — Holiday Hero SKUs", "google-ads", "active", "Sales", "India", "Seasonal Gift Buyers", 75000, 4.0, 120, 0, 32000, 0.028, 0.49, 0.031, 88, False),
    ("CMP-GOO-105", "Display — Broad Competitor Conquest", "google-ads", "active", "Awareness", "APAC", "Tech Enthusiasts", 62000, 2.8, 175, 0, 74000, 0.0046, 0.62, 0.0095, 76, False),  # Critical underperformer (~1.16x)
    ("CMP-GOO-106", "Search — Q3 Mid-Year Clearance", "google-ads", "completed", "Sales", "North America", "Price-Sensitive Buyers", 58000, 3.5, 185, 75, 25000, 0.030, 0.68, 0.031, 86, False),

    # Meta Ads (6)
    ("CMP-MET-201", "IG Reels — Dynamic Retargeting", "meta-ads", "active", "Conversions", "North America", "Cart Abandoners 14d", 118000, 4.2, 209, 0, 33000, 0.029, 0.68, 0.036, 102, False),
    ("CMP-MET-202", "FB Carousel — Lookalike 1% Purchasers", "meta-ads", "active", "Sales", "Europe", "1% LTV Lookalike", 136000, 3.5, 209, 0, 41000, 0.021, 0.72, 0.026, 94, False),
    ("CMP-MET-203", "IG Stories — Creator UGC Launch", "meta-ads", "active", "Traffic", "India", "Gen Z & Millennials", 78000, 3.0, 165, 0, 56000, 0.0095, 0.62, 0.015, 72, False),  # Low CTR fatigue + underperformer (~1.74x)
    ("CMP-MET-204", "Meta Advantage+ — Festive Bundle", "meta-ads", "active", "Sales", "North America", "Broad Advantage+", 88000, 3.8, 95, 0, 48000, 0.026, 0.66, 0.028, 104, False),
    ("CMP-MET-205", "FB Video — Cold Broad Awareness", "meta-ads", "paused", "Awareness", "APAC", "Cold Interest Graph", 66000, 2.6, 160, 22, 62000, 0.0085, 0.56, 0.010, 68, False),  # Critical underperformer (~1.21x)
    ("CMP-MET-206", "IG Collection — Spring Drop Preview", "meta-ads", "draft", "Conversions", "Europe", "Waitlist Subscribers", 28000, 3.6, 0, 0, 0, 0.0, 0.0, 0.0, 0, False),  # Draft with 0 metrics

    # LinkedIn Ads (4)
    ("CMP-LIN-301", "ABM — Enterprise CFO Outreach", "linkedin-ads", "active", "Lead Gen", "North America", "Fortune 1000 Finance", 125000, 3.0, 209, 0, 9200, 0.0092, 3.15, 0.029, 340, True),
    ("CMP-LIN-302", "Sponsored Content — SaaS Demo Push", "linkedin-ads", "active", "Lead Gen", "Europe", "VP Marketing & Growth", 95000, 3.2, 180, 0, 8000, 0.0115, 2.95, 0.032, 330, True),
    ("CMP-LIN-303", "InMail — Executive Webinar Series", "linkedin-ads", "active", "Leads", "APAC", "Directors & Heads", 64000, 2.8, 145, 0, 6500, 0.0080, 3.90, 0.021, 240, True),  # Critical underperformer (~1.29x)
    ("CMP-LIN-304", "Retargeting — Case Study Carousel", "linkedin-ads", "completed", "Conversions", "North America", "Pricing Page Visitors", 48000, 3.6, 190, 50, 5400, 0.0175, 2.40, 0.031, 320, True),

    # Organic Search (4) — includes SEO agency retainer & content production tooling spend
    ("CMP-ORG-401", "SEO — High-Intent Comparison Pages", "organic-search", "active", "Traffic", "Global", "Bottom-Funnel Researchers", 78000, 6.0, 209, 0, 24000, 0.044, 0.28, 0.028, 98, True),
    ("CMP-ORG-402", "Content Hub — Analytics Playbooks", "organic-search", "active", "Leads", "North America", "Growth Practitioners", 62000, 5.0, 209, 0, 20000, 0.034, 0.34, 0.025, 94, True),
    ("CMP-ORG-403", "Technical SEO — Core Product Schema", "organic-search", "active", "Sales", "Europe", "Organic Shoppers", 42000, 6.2, 160, 0, 17500, 0.039, 0.26, 0.030, 102, False),
    ("CMP-ORG-404", "SEO — Localized India Landing Pages", "organic-search", "active", "Traffic", "India", "Regional Searchers", 34000, 5.2, 130, 0, 15500, 0.035, 0.27, 0.026, 86, False),

    # Email Marketing (4) — includes ESP/CRM platform licensing & lifecycle creative ops
    ("CMP-EMA-501", "Lifecycle — Cart Recovery Sequence", "email-marketing", "active", "Conversions", "Global", "Abandoned Checkout", 42000, 8.0, 209, 0, 8200, 0.072, 0.28, 0.046, 104, False),
    ("CMP-EMA-502", "VIP — Early Access Loyalty Drop", "email-marketing", "active", "Sales", "North America", "Gold & Platinum Tier", 34000, 9.0, 195, 0, 5800, 0.088, 0.30, 0.052, 118, False),
    ("CMP-EMA-503", "Newsletter — Weekly Product Digest", "email-marketing", "active", "Retention", "Global", "Active Subscribers", 46000, 5.5, 209, 0, 13500, 0.046, 0.32, 0.031, 88, False),
    ("CMP-EMA-504", "Win-Back — 90-Day Lapsed Buyers", "email-marketing", "paused", "Retention", "Europe", "Inactive Customers", 26000, 4.5, 170, 28, 4200, 0.030, 0.42, 0.026, 78, False),
]

FIRST_NAMES = [
    "Aarav", "Ananya", "Rohan", "Priya", "Vikram", "Neha", "Kabir", "Ishita",
    "Olivia", "Liam", "Emma", "Noah", "Sophia", "Lucas", "Maya", "Ethan",
    "Chloe", "Arjun", "Elena", "Daniel", "Amara", "Mateo", "Hana", "Zoe",
    "Siddharth", "Claire", "Marcus", "Meera", "Freya", "Devon", "Tara", "Rafael",
]
LAST_NAMES = [
    "Sharma", "Patel", "Nair", "Kapoor", "Verma", "Menon", "Reddy", "Gupta",
    "Anderson", "Martinez", "Chen", "Thompson", "Garcia", "Kim", "O'Connor", "Rossi",
    "Müller", "Dubois", "Bennett", "Singh", "Kowalski", "Tanaka", "Sato", "Brooks",
]
REGIONS_COUNTRIES = [
    ("North America", "United States"),
    ("North America", "Canada"),
    ("India", "India"),
    ("Europe", "United Kingdom"),
    ("Europe", "Germany"),
    ("APAC", "Singapore"),
    ("APAC", "Australia"),
]
PRODUCT_CATEGORIES = [
    "Analytics Suite",
    "Apparel & Gear",
    "Smart Electronics",
    "Home Essentials",
    "Beauty & Care",
    "Enterprise Add-Ons",
]


def _ensure_demo_user(db: Session) -> User:
    settings = get_settings()
    email = settings.demo_user_email.strip().lower()
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user:
        return user

    demo_password = settings.demo_user_password
    if not demo_password:
        raise ValueError(
            "DEMO_USER_PASSWORD must be configured in your .env file before running seed_data."
        )
    user = User(
        full_name=settings.demo_user_name,
        email=email,
        password_hash=hash_password(demo_password),
        role=settings.demo_user_role,
        job_title="Digital Marketing & Analytics Associate",
        company="DeltaX Portfolio Demo",
        preferences=default_user_preferences(),
    )
    db.add(user)
    db.flush()
    return user


def _ensure_channels(db: Session) -> dict[str, MarketingChannel]:
    existing = {c.slug: c for c in db.execute(select(MarketingChannel)).scalars().all()}
    for spec in CHANNELS_SPEC:
        if spec["slug"] not in existing:
            ch = MarketingChannel(**spec)
            db.add(ch)
            db.flush()
            existing[ch.slug] = ch
    return existing


def _seed_campaigns_and_metrics(
    db: Session,
    channels: dict[str, MarketingChannel],
    owner: User,
    today: date,
    rng: random.Random,
) -> list[Campaign]:
    existing_count = db.execute(select(func.count(Campaign.id))).scalar_one()
    if existing_count > 0:
        return list(db.execute(select(Campaign)).scalars().all())

    created_campaigns: list[Campaign] = []
    metrics_buffer: list[DailyCampaignMetric] = []

    for spec in CAMPAIGNS_SPEC:
        (
            code,
            name,
            ch_slug,
            status_val,
            objective,
            region,
            audience,
            budget,
            target_roas,
            start_off,
            end_off,
            daily_imp,
            ctr_base,
            cpc_base,
            cvr_base,
            aov_base,
            weekday_skew,
        ) = spec

        start_d = today - timedelta(days=start_off) if start_off > 0 else today + timedelta(days=7)
        end_d = today - timedelta(days=end_off) if start_off > 0 else today + timedelta(days=45)
        if status_val == "active":
            end_d = today + timedelta(days=30)

        camp = Campaign(
            code=code,
            name=name,
            channel_id=channels[ch_slug].id,
            created_by_id=owner.id,
            status=status_val,
            objective=objective,
            target_audience=audience,
            region=region,
            budget=Decimal(str(round(budget, 2))),
            target_roas=Decimal(str(target_roas)),
            start_date=start_d,
            end_date=end_d,
            notes=f"Synthetic demonstration campaign for {channels[ch_slug].name} portfolio analytics.",
        )
        db.add(camp)
        db.flush()
        created_campaigns.append(camp)

        if status_val == "draft" or daily_imp == 0:
            continue

        metric_end = today if status_val == "active" else (today - timedelta(days=end_off))
        cursor = start_d
        total_days = max(1, (metric_end - start_d).days + 1)

        day_idx = 0
        while cursor <= metric_end:
            # Smooth seasonal curve + Q4 ramp-up + day-of-week rhythm
            progress = day_idx / total_days
            holiday_boost = 1.0
            if cursor.month == 11 and cursor.day >= 20:
                holiday_boost = 1.38
            elif cursor.month == 12:
                holiday_boost = 1.28
            elif cursor.month == 10:
                holiday_boost = 1.12

            dow = cursor.weekday()
            if weekday_skew:
                dow_factor = 1.16 if dow < 5 else 0.58
            else:
                dow_factor = 1.08 if dow in (4, 5, 6) else 0.96

            trend_factor = 0.88 + 0.24 * math.sin(progress * math.pi * 1.4)
            noise = rng.uniform(0.84, 1.18)

            impressions = max(250, int(round(daily_imp * holiday_boost * dow_factor * trend_factor * noise)))
            ctr = max(0.002, min(0.25, ctr_base * rng.uniform(0.82, 1.20)))
            clicks = max(1, min(impressions, int(round(impressions * ctr))))

            # Plant realistic anomalies in the last 14 days for anomaly detector
            spend_mult = 1.0
            cvr_mult = 1.0
            if code == "CMP-GOO-102" and cursor == today - timedelta(days=4):
                spend_mult = 2.65
                cvr_mult = 0.48
            elif code == "CMP-MET-201" and cursor == today - timedelta(days=6):
                cvr_mult = 2.45
            elif code == "CMP-LIN-303" and cursor == today - timedelta(days=8):
                spend_mult = 2.40

            cpc = max(0.02, cpc_base * rng.uniform(0.86, 1.16) * spend_mult)
            spend = round(clicks * cpc, 2)

            cvr = max(0.002, min(0.38, cvr_base * rng.uniform(0.75, 1.28) * cvr_mult))
            conversions = max(0, min(clicks, int(round(clicks * cvr))))

            aov = aov_base * rng.uniform(0.85, 1.22)
            revenue = round(conversions * aov, 2)
            reach = int(round(impressions * rng.uniform(0.68, 0.86)))

            metrics_buffer.append(
                DailyCampaignMetric(
                    campaign_id=camp.id,
                    metric_date=cursor,
                    impressions=impressions,
                    reach=reach,
                    clicks=clicks,
                    conversions=conversions,
                    spend=Decimal(f"{spend:.2f}"),
                    revenue=Decimal(f"{revenue:.2f}"),
                )
            )
            cursor += timedelta(days=1)
            day_idx += 1

    db.bulk_save_objects(metrics_buffer)
    db.flush()
    return created_campaigns


def _seed_customers_and_transactions(
    db: Session,
    channels: dict[str, MarketingChannel],
    campaigns: list[Campaign],
    today: date,
    rng: random.Random,
) -> None:
    if db.execute(select(func.count(Customer.id))).scalar_one() > 0:
        return

    active_campaigns = [c for c in campaigns if c.status != "draft"]
    ch_list = list(channels.values())
    ch_weights = [0.30, 0.27, 0.10, 0.20, 0.13]

    # Distinct archetypes ensure clean, interpretable K-Means clusters
    archetypes = [
        ("champion", 0.20, (1, 18), (7, 14), (160, 420), "Platinum"),
        ("loyal", 0.28, (8, 42), (4, 8), (95, 220), "Gold"),
        ("at_risk", 0.24, (65, 130), (2, 5), (85, 195), "Silver"),
        ("dormant", 0.28, (115, 205), (1, 2), (45, 130), "Standard"),
    ]

    customers: list[Customer] = []
    archetype_assignments: list[tuple[tuple[int, int], tuple[int, int], tuple[int, int]]] = []

    for i in range(600):
        fn = rng.choice(FIRST_NAMES)
        ln = rng.choice(LAST_NAMES)
        region, country = rng.choice(REGIONS_COUNTRIES)
        acq_ch = rng.choices(ch_list, weights=ch_weights, k=1)[0]

        roll = rng.random()
        cum = 0.0
        chosen = archetypes[-1]
        for arch in archetypes:
            cum += arch[1]
            if roll <= cum:
                chosen = arch
                break
        _, _, rec_rng, freq_rng, amt_rng, tier = chosen
        signup_days_ago = rng.randint(max(rec_rng[1] + 20, 90), 340)

        cust = Customer(
            customer_code=f"CUS-{10001 + i}",
            full_name=f"{fn} {ln}",
            email=f"{fn.lower()}.{ln.lower().replace(chr(39), '')}.{10001 + i}@synthetic-marketiq.example",
            region=region,
            country=country,
            loyalty_tier=tier,
            acquisition_channel_id=acq_ch.id,
            signup_date=today - timedelta(days=signup_days_ago),
        )
        customers.append(cust)
        archetype_assignments.append((rec_rng, freq_rng, amt_rng))

    db.add_all(customers)
    db.flush()

    tx_buffer: list[CustomerTransaction] = []
    order_seq = 50000
    for cust, (rec_rng, freq_rng, amt_rng) in zip(customers, archetype_assignments):
        n_orders = rng.randint(freq_rng[0], freq_rng[1])
        most_recent_days = rng.randint(rec_rng[0], rec_rng[1])
        for j in range(n_orders):
            if j == 0:
                tx_days_ago = most_recent_days
            else:
                tx_days_ago = min(
                    (today - cust.signup_date).days,
                    most_recent_days + rng.randint(j * 12, j * 30 + 18),
                )
            tx_date = today - timedelta(days=max(0, tx_days_ago))
            camp = rng.choice(active_campaigns)
            units = rng.choices([1, 2, 3, 4], weights=[0.52, 0.28, 0.14, 0.06], k=1)[0]
            unit_price = rng.uniform(amt_rng[0], amt_rng[1])
            amount = round(unit_price * (0.65 + 0.35 * units), 2)
            order_status = rng.choices(["completed", "refunded", "pending"], weights=[0.93, 0.04, 0.03], k=1)[0]
            order_seq += 1
            tx_buffer.append(
                CustomerTransaction(
                    order_code=f"ORD-{order_seq}",
                    customer_id=cust.id,
                    campaign_id=camp.id,
                    channel_id=camp.channel_id,
                    transaction_date=tx_date,
                    product_category=rng.choice(PRODUCT_CATEGORIES),
                    units=units,
                    amount=Decimal(f"{amount:.2f}"),
                    order_status=order_status,
                )
            )

    db.bulk_save_objects(tx_buffer)
    db.flush()


def _seed_initial_reports(db: Session, owner: User, today: date) -> None:
    if db.execute(select(func.count(ReportHistory.id))).scalar_one() > 0:
        return
    start_90 = today - timedelta(days=90)
    db.add_all(
        [
            ReportHistory(
                title="Q4 Executive Channel Performance",
                report_type="channel_performance",
                report_format="pdf",
                file_name="marketiq_q4_executive_channel_performance.pdf",
                start_date=start_90,
                end_date=today,
                filters={},
                summary_snapshot={"note": "Seeded demonstration report metadata"},
                row_count=5,
                generated_by_id=owner.id,
            ),
            ReportHistory(
                title="All Campaigns ROI & ROAS Audit",
                report_type="roi_summary",
                report_format="csv",
                file_name="marketiq_all_campaigns_roi_summary.csv",
                start_date=today - timedelta(days=209),
                end_date=today,
                filters={},
                summary_snapshot={"note": "Seeded demonstration report metadata"},
                row_count=24,
                generated_by_id=owner.id,
            ),
        ]
    )
    db.flush()


def seed_all(db: Session) -> dict[str, int]:
    """Idempotently populate MarketIQ PostgreSQL tables."""
    rng = random.Random(20261222)
    today = date.today()

    owner = _ensure_demo_user(db)
    channels = _ensure_channels(db)
    campaigns = _seed_campaigns_and_metrics(db, channels, owner, today, rng)
    _seed_customers_and_transactions(db, channels, campaigns, today, rng)
    _seed_initial_reports(db, owner, today)
    db.commit()

    # Generate initial evidence-backed AI insights directly from DB rows
    if db.execute(select(func.count(AIInsight.id))).scalar_one() == 0:
        generate_and_persist_insights(db, use_ollama=False)

    counts = {
        "users": db.execute(select(func.count(User.id))).scalar_one(),
        "channels": db.execute(select(func.count(MarketingChannel.id))).scalar_one(),
        "campaigns": db.execute(select(func.count(Campaign.id))).scalar_one(),
        "daily_metrics": db.execute(select(func.count(DailyCampaignMetric.id))).scalar_one(),
        "customers": db.execute(select(func.count(Customer.id))).scalar_one(),
        "transactions": db.execute(select(func.count(CustomerTransaction.id))).scalar_one(),
        "insights": db.execute(select(func.count(AIInsight.id))).scalar_one(),
        "reports": db.execute(select(func.count(ReportHistory.id))).scalar_one(),
    }
    return counts


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    session = SessionLocal()
    try:
        result = seed_all(session)
        logger.info("MarketIQ seed complete: %s", result)
        print("MarketIQ seed complete:", result)
    finally:
        session.close()
