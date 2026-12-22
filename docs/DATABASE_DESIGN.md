# MarketIQ — Database Design

MarketIQ uses **PostgreSQL** with 8 normalized relational tables managed via **Alembic** (`backend/alembic/versions/0001_initial_schema.py`). A reference SQL DDL mirror is kept in [`database/schema.sql`](../database/schema.sql).

## Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ campaigns : "creates"
    users ||--o{ report_history : "generates"
    marketing_channels ||--o{ campaigns : "categorizes"
    marketing_channels ||--o{ customers : "acquires"
    marketing_channels ||--o{ customer_transactions : "attributes"
    marketing_channels ||--o{ ai_insights : "targets"
    campaigns ||--o{ daily_campaign_metrics : "records"
    campaigns ||--o{ customer_transactions : "attributes"
    campaigns ||--o{ ai_insights : "references"
    customers ||--o{ customer_transactions : "places"
```

## Table Reference

### 1. `users`
Stores analyst accounts, salted `bcrypt` password hashes, and persisted UI preferences (`JSON`).
- **Primary Key**: `id`
- **Unique Index**: `email`
- **Preferences JSON**: `theme`, `currency`, `default_date_range`, `compact_tables`, `show_demo_banner`, `auto_refresh_minutes`

### 2. `marketing_channels`
Lookup table for the 5 supported advertising/acquisition platforms (`Google Ads`, `Meta Ads`, `LinkedIn Ads`, `Organic Search`, `Email Marketing`).
- **Primary Key**: `id`
- **Unique Constraints**: `slug`, `name`
- **Metadata**: `category` (`paid`/`organic`/`owned`), `brand_color`, `is_paid`, `data_source_note`

### 3. `campaigns`
Core advertising campaign entity with budgets, objectives, target ROAS, and date windows.
- **Primary Key**: `id`
- **Foreign Keys**: `channel_id → marketing_channels.id (RESTRICT)`, `created_by_id → users.id (SET NULL)`
- **Unique Index**: `code`
- **Check Constraints**: `budget >= 0`, `end_date >= start_date`, `status IN ('active','paused','completed','draft')`
- **Composite Indexes**: `(channel_id, status)`, `(start_date, end_date)`

### 4. `daily_campaign_metrics`
High-volume fact table storing daily funnel performance per campaign.
- **Primary Key**: `id` (`BIGSERIAL`)
- **Foreign Key**: `campaign_id → campaigns.id (CASCADE)`
- **Unique Constraint**: `(campaign_id, metric_date)`
- **Check Constraints**: non-negative counts/amounts, `clicks <= impressions`, `conversions <= clicks`
- **Indexes**: `metric_date`, `(campaign_id, metric_date)`

### 5. `customers`
Synthetic CRM customer directory powering RFM and K-Means segmentation.
- **Primary Key**: `id`
- **Foreign Key**: `acquisition_channel_id → marketing_channels.id (SET NULL)`
- **Unique Constraints**: `customer_code`, `email`
- **Composite Index**: `(region, loyalty_tier)`

### 6. `customer_transactions`
Order history linking synthetic customers to campaigns and channels.
- **Primary Key**: `id`
- **Foreign Keys**: `customer_id → customers.id (CASCADE)`, `campaign_id → campaigns.id (SET NULL)`, `channel_id → marketing_channels.id (SET NULL)`
- **Unique Index**: `order_code`
- **Check Constraints**: `amount >= 0`, `units >= 1`, `order_status IN ('completed','refunded','pending')`
- **Composite Index**: `(customer_id, transaction_date)`

### 7. `ai_insights`
Persisted audit trail of AI-generated business recommendations.
- **Primary Key**: `id`
- **Foreign Keys**: `campaign_id → campaigns.id (SET NULL)`, `channel_id → marketing_channels.id (SET NULL)`
- **Check Constraints**: valid `severity`, `status` (`open`/`applied`/`dismissed`), `source` (`ollama`/`analytics_fallback`)
- **Structured Payload**: `evidence` (`JSON`), `estimated_budget_delta` (`NUMERIC(14,2)`), `confidence` (`NUMERIC(5,2)`)

### 8. `report_history`
Audit metadata of generated CSV and PDF exports allowing instant regeneration/re-download.
- **Primary Key**: `id`
- **Foreign Key**: `generated_by_id → users.id (SET NULL)`
- **Check Constraints**: `report_format IN ('csv','pdf')`, valid `report_type` enum

## Seeded Synthetic Dataset Volumes

| Table | Seeded Rows | Notes |
| --- | ---: | --- |
| `users` | 1 | Local demo analyst (credentials from `.env`) |
| `marketing_channels` | 5 | Google Ads, Meta Ads, LinkedIn Ads, Organic Search, Email Marketing |
| `campaigns` | 24 | Active, paused, completed, and draft across 4 performance tiers |
| `daily_campaign_metrics` | 4,008 | ~210 days (~7 months) with weekly seasonality, Q4 surge & anomalies |
| `customers` | 600 | 4 loyalty archetypes across North America, India, Europe, APAC |
| `customer_transactions` | 3,076 | Completed/refunded/pending orders linked to campaigns & channels |
| `ai_insights` | 9 | Generated directly from PostgreSQL aggregates |
| `report_history` | 2 | Seeded executive history examples |

> All records are **synthetic demonstration data** generated deterministically (`random.Random(20261222)`).
