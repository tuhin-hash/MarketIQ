"""SQLAlchemy ORM models for MarketIQ."""

from app.models.campaign import Campaign
from app.models.channel import MarketingChannel
from app.models.customer import Customer
from app.models.insight import AIInsight
from app.models.metric import DailyCampaignMetric
from app.models.report import ReportHistory
from app.models.transaction import CustomerTransaction
from app.models.user import User

__all__ = [
    "User",
    "MarketingChannel",
    "Campaign",
    "DailyCampaignMetric",
    "Customer",
    "CustomerTransaction",
    "AIInsight",
    "ReportHistory",
]
