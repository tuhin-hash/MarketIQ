"""Initial MarketIQ normalized PostgreSQL schema.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=40), nullable=False, server_default="analyst"),
        sa.Column("job_title", sa.String(length=120), nullable=False, server_default="Marketing Analytics Associate"),
        sa.Column("company", sa.String(length=120), nullable=False, server_default="MarketIQ Demo Corp"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("preferences", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "marketing_channels",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=60), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("brand_color", sa.String(length=16), nullable=False, server_default="#3B82F6"),
        sa.Column("is_paid", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column(
            "data_source_note",
            sa.String(length=255),
            nullable=False,
            server_default="Synthetic demonstration dataset (no live platform API connection)",
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("name", name="uq_marketing_channels_name"),
    )
    op.create_index("ix_marketing_channels_id", "marketing_channels", ["id"])
    op.create_index("ix_marketing_channels_slug", "marketing_channels", ["slug"], unique=True)

    op.create_table(
        "campaigns",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("channel_id", sa.Integer(), sa.ForeignKey("marketing_channels.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("created_by_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="active"),
        sa.Column("objective", sa.String(length=60), nullable=False, server_default="Conversions"),
        sa.Column("target_audience", sa.String(length=160), nullable=False, server_default="Broad Digital Buyers"),
        sa.Column("region", sa.String(length=80), nullable=False, server_default="North America"),
        sa.Column("budget", sa.Numeric(14, 2), nullable=False, server_default="0.00"),
        sa.Column("target_roas", sa.Numeric(8, 2), nullable=False, server_default="3.00"),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("budget >= 0", name="ck_campaigns_budget_non_negative"),
        sa.CheckConstraint("end_date >= start_date", name="ck_campaigns_valid_date_range"),
        sa.CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'draft')",
            name="ck_campaigns_status_valid",
        ),
    )
    op.create_index("ix_campaigns_id", "campaigns", ["id"])
    op.create_index("ix_campaigns_code", "campaigns", ["code"], unique=True)
    op.create_index("ix_campaigns_name", "campaigns", ["name"])
    op.create_index("ix_campaigns_channel_id", "campaigns", ["channel_id"])
    op.create_index("ix_campaigns_status", "campaigns", ["status"])
    op.create_index("ix_campaigns_channel_status", "campaigns", ["channel_id", "status"])
    op.create_index("ix_campaigns_dates", "campaigns", ["start_date", "end_date"])

    op.create_table(
        "daily_campaign_metrics",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("campaign_id", sa.Integer(), sa.ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False),
        sa.Column("metric_date", sa.Date(), nullable=False),
        sa.Column("impressions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reach", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("clicks", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("conversions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("spend", sa.Numeric(14, 2), nullable=False, server_default="0.00"),
        sa.Column("revenue", sa.Numeric(14, 2), nullable=False, server_default="0.00"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("campaign_id", "metric_date", name="uq_daily_metrics_campaign_date"),
        sa.CheckConstraint("impressions >= 0", name="ck_metrics_impressions_non_neg"),
        sa.CheckConstraint("clicks >= 0", name="ck_metrics_clicks_non_neg"),
        sa.CheckConstraint("conversions >= 0", name="ck_metrics_conversions_non_neg"),
        sa.CheckConstraint("spend >= 0", name="ck_metrics_spend_non_neg"),
        sa.CheckConstraint("revenue >= 0", name="ck_metrics_revenue_non_neg"),
        sa.CheckConstraint("clicks <= impressions", name="ck_metrics_clicks_lte_impressions"),
        sa.CheckConstraint("conversions <= clicks", name="ck_metrics_conversions_lte_clicks"),
    )
    op.create_index("ix_daily_metrics_campaign_id", "daily_campaign_metrics", ["campaign_id"])
    op.create_index("ix_daily_metrics_date", "daily_campaign_metrics", ["metric_date"])
    op.create_index("ix_daily_metrics_campaign_date", "daily_campaign_metrics", ["campaign_id", "metric_date"])

    op.create_table(
        "customers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("customer_code", sa.String(length=40), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("region", sa.String(length=80), nullable=False),
        sa.Column("country", sa.String(length=80), nullable=False),
        sa.Column("loyalty_tier", sa.String(length=32), nullable=False, server_default="Standard"),
        sa.Column(
            "acquisition_channel_id",
            sa.Integer(),
            sa.ForeignKey("marketing_channels.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("signup_date", sa.Date(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("email", name="uq_customers_email"),
    )
    op.create_index("ix_customers_id", "customers", ["id"])
    op.create_index("ix_customers_customer_code", "customers", ["customer_code"], unique=True)
    op.create_index("ix_customers_region", "customers", ["region"])
    op.create_index("ix_customers_acquisition_channel_id", "customers", ["acquisition_channel_id"])
    op.create_index("ix_customers_region_tier", "customers", ["region", "loyalty_tier"])

    op.create_table(
        "customer_transactions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_code", sa.String(length=40), nullable=False),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("campaign_id", sa.Integer(), sa.ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True),
        sa.Column("channel_id", sa.Integer(), sa.ForeignKey("marketing_channels.id", ondelete="SET NULL"), nullable=True),
        sa.Column("transaction_date", sa.Date(), nullable=False),
        sa.Column("product_category", sa.String(length=80), nullable=False),
        sa.Column("units", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("order_status", sa.String(length=24), nullable=False, server_default="completed"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("amount >= 0", name="ck_transactions_amount_non_neg"),
        sa.CheckConstraint("units >= 1", name="ck_transactions_units_positive"),
        sa.CheckConstraint(
            "order_status IN ('completed', 'refunded', 'pending')",
            name="ck_transactions_status_valid",
        ),
    )
    op.create_index("ix_customer_transactions_id", "customer_transactions", ["id"])
    op.create_index("ix_customer_transactions_order_code", "customer_transactions", ["order_code"], unique=True)
    op.create_index("ix_customer_transactions_customer_id", "customer_transactions", ["customer_id"])
    op.create_index("ix_customer_transactions_campaign_id", "customer_transactions", ["campaign_id"])
    op.create_index("ix_customer_transactions_channel_id", "customer_transactions", ["channel_id"])
    op.create_index("ix_transactions_customer_date", "customer_transactions", ["customer_id", "transaction_date"])
    op.create_index("ix_transactions_date", "customer_transactions", ["transaction_date"])

    op.create_table(
        "ai_insights",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("category", sa.String(length=60), nullable=False),
        sa.Column("severity", sa.String(length=24), nullable=False, server_default="info"),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="open"),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="analytics_fallback"),
        sa.Column("model_name", sa.String(length=80), nullable=True),
        sa.Column("campaign_id", sa.Integer(), sa.ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True),
        sa.Column("channel_id", sa.Integer(), sa.ForeignKey("marketing_channels.id", ondelete="SET NULL"), nullable=True),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("recommendation", sa.Text(), nullable=False),
        sa.Column("expected_impact", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("estimated_budget_delta", sa.Numeric(14, 2), nullable=True),
        sa.Column("confidence", sa.Numeric(5, 2), nullable=False, server_default="0.80"),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "severity IN ('critical', 'warning', 'opportunity', 'positive', 'info')",
            name="ck_insights_severity_valid",
        ),
        sa.CheckConstraint(
            "status IN ('open', 'applied', 'dismissed')",
            name="ck_insights_status_valid",
        ),
        sa.CheckConstraint(
            "source IN ('ollama', 'analytics_fallback')",
            name="ck_insights_source_valid",
        ),
    )
    op.create_index("ix_ai_insights_id", "ai_insights", ["id"])
    op.create_index("ix_ai_insights_category", "ai_insights", ["category"])
    op.create_index("ix_ai_insights_campaign_id", "ai_insights", ["campaign_id"])
    op.create_index("ix_ai_insights_channel_id", "ai_insights", ["channel_id"])
    op.create_index("ix_insights_category_severity", "ai_insights", ["category", "severity"])
    op.create_index("ix_insights_status_created", "ai_insights", ["status", "created_at"])

    op.create_table(
        "report_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("report_type", sa.String(length=48), nullable=False),
        sa.Column("report_format", sa.String(length=12), nullable=False),
        sa.Column("file_name", sa.String(length=240), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("filters", sa.JSON(), nullable=False),
        sa.Column("summary_snapshot", sa.JSON(), nullable=False),
        sa.Column("row_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("generated_by_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("report_format IN ('csv', 'pdf')", name="ck_reports_format_valid"),
        sa.CheckConstraint(
            "report_type IN ('campaign_performance', 'channel_performance', 'roi_summary', 'date_range_executive')",
            name="ck_reports_type_valid",
        ),
    )
    op.create_index("ix_report_history_id", "report_history", ["id"])
    op.create_index("ix_report_history_report_type", "report_history", ["report_type"])
    op.create_index("ix_report_history_generated_by_id", "report_history", ["generated_by_id"])
    op.create_index("ix_reports_created_at", "report_history", ["created_at"])


def downgrade() -> None:
    op.drop_table("report_history")
    op.drop_table("ai_insights")
    op.drop_table("customer_transactions")
    op.drop_table("customers")
    op.drop_table("daily_campaign_metrics")
    op.drop_table("campaigns")
    op.drop_table("marketing_channels")
    op.drop_table("users")
