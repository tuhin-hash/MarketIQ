-- Reference SQL schema mirroring Alembic revision 0001_initial_schema.
-- Primary database management uses Alembic (`alembic upgrade head`).

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(40) NOT NULL DEFAULT 'analyst',
    job_title VARCHAR(120) NOT NULL DEFAULT 'Marketing Analytics Associate',
    company VARCHAR(120) NOT NULL DEFAULT 'MarketIQ Demo Corp',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    preferences JSON NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE marketing_channels (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(40) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    brand_color VARCHAR(16) NOT NULL DEFAULT '#3B82F6',
    is_paid BOOLEAN NOT NULL DEFAULT TRUE,
    data_source_note VARCHAR(255) NOT NULL DEFAULT 'Synthetic demonstration dataset (no live platform API connection)',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE campaigns (
    id SERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(180) NOT NULL,
    channel_id INTEGER NOT NULL REFERENCES marketing_channels(id) ON DELETE RESTRICT,
    created_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'draft')),
    objective VARCHAR(60) NOT NULL DEFAULT 'Conversions',
    target_audience VARCHAR(160) NOT NULL DEFAULT 'Broad Digital Buyers',
    region VARCHAR(80) NOT NULL DEFAULT 'North America',
    budget NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (budget >= 0),
    target_roas NUMERIC(8, 2) NOT NULL DEFAULT 3.00,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_date >= start_date)
);

CREATE TABLE daily_campaign_metrics (
    id BIGSERIAL PRIMARY KEY,
    campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    metric_date DATE NOT NULL,
    impressions INTEGER NOT NULL DEFAULT 0 CHECK (impressions >= 0),
    reach INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0 CHECK (clicks >= 0),
    conversions INTEGER NOT NULL DEFAULT 0 CHECK (conversions >= 0),
    spend NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (spend >= 0),
    revenue NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (revenue >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (campaign_id, metric_date),
    CHECK (clicks <= impressions),
    CHECK (conversions <= clicks)
);

CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    customer_code VARCHAR(40) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    region VARCHAR(80) NOT NULL,
    country VARCHAR(80) NOT NULL,
    loyalty_tier VARCHAR(32) NOT NULL DEFAULT 'Standard',
    acquisition_channel_id INTEGER REFERENCES marketing_channels(id) ON DELETE SET NULL,
    signup_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE customer_transactions (
    id SERIAL PRIMARY KEY,
    order_code VARCHAR(40) NOT NULL UNIQUE,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
    channel_id INTEGER REFERENCES marketing_channels(id) ON DELETE SET NULL,
    transaction_date DATE NOT NULL,
    product_category VARCHAR(80) NOT NULL,
    units INTEGER NOT NULL DEFAULT 1 CHECK (units >= 1),
    amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
    order_status VARCHAR(24) NOT NULL DEFAULT 'completed' CHECK (order_status IN ('completed', 'refunded', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ai_insights (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(60) NOT NULL,
    severity VARCHAR(24) NOT NULL DEFAULT 'info' CHECK (severity IN ('critical', 'warning', 'opportunity', 'positive', 'info')),
    status VARCHAR(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'applied', 'dismissed')),
    source VARCHAR(32) NOT NULL DEFAULT 'analytics_fallback' CHECK (source IN ('ollama', 'analytics_fallback')),
    model_name VARCHAR(80),
    campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
    channel_id INTEGER REFERENCES marketing_channels(id) ON DELETE SET NULL,
    summary TEXT NOT NULL,
    recommendation TEXT NOT NULL,
    expected_impact VARCHAR(240) NOT NULL DEFAULT '',
    estimated_budget_delta NUMERIC(14, 2),
    confidence NUMERIC(5, 2) NOT NULL DEFAULT 0.80,
    evidence JSON NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE report_history (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    report_type VARCHAR(48) NOT NULL CHECK (report_type IN ('campaign_performance', 'channel_performance', 'roi_summary', 'date_range_executive')),
    report_format VARCHAR(12) NOT NULL CHECK (report_format IN ('csv', 'pdf')),
    file_name VARCHAR(240) NOT NULL,
    start_date DATE,
    end_date DATE,
    filters JSON NOT NULL,
    summary_snapshot JSON NOT NULL,
    row_count INTEGER NOT NULL DEFAULT 0,
    generated_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_campaigns_channel_status ON campaigns(channel_id, status);
CREATE INDEX ix_campaigns_dates ON campaigns(start_date, end_date);
CREATE INDEX ix_daily_metrics_date ON daily_campaign_metrics(metric_date);
CREATE INDEX ix_daily_metrics_campaign_date ON daily_campaign_metrics(campaign_id, metric_date);
CREATE INDEX ix_customers_region_tier ON customers(region, loyalty_tier);
CREATE INDEX ix_transactions_customer_date ON customer_transactions(customer_id, transaction_date);
CREATE INDEX ix_transactions_date ON customer_transactions(transaction_date);
CREATE INDEX ix_insights_category_severity ON ai_insights(category, severity);
CREATE INDEX ix_insights_status_created ON ai_insights(status, created_at);
CREATE INDEX ix_reports_created_at ON report_history(created_at);
