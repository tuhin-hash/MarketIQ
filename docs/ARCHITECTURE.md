# MarketIQ — System Architecture

MarketIQ follows a clean, modular three-tier architecture designed for maintainability, testability, and production readiness.

## High-Level Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                     React 18 + TypeScript + Vite                       │
│   Tailwind CSS • Recharts • Framer Motion • Lucide • React Router      │
│   (Dark/Light Themes • JWT Auth Context • Toast UX • Responsive Shell) │
└────────────────────────────────┬───────────────────────────────────────┘
                                 │ REST JSON / Blob Downloads (Bearer JWT)
                                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        FastAPI Backend (Python)                        │
│  ┌────────────────┐  ┌──────────────────┐  ┌────────────────────────┐  │
│  │  API v1 Routes │→ │  Domain Services │→ │  Analytics / ML / AI   │  │
│  │ (Pydantic I/O) │  │  (CRUD, Reports) │  │ (Pandas, NumPy, SKL)   │  │
│  └────────────────┘  └──────────────────┘  └───────────┬────────────┘  │
└────────────────────────────────┬───────────────────────┼───────────────┘
                                 │ SQLAlchemy 2.x        │ Optional HTTP
                                 │ Alembic Migrations    │ (graceful fallback)
                                 ▼                       ▼
                    ┌────────────────────────┐  ┌─────────────────────┐
                    │   PostgreSQL 14 / 16   │  │  Local Ollama LLM   │
                    │  (8 normalised tables) │  │  (llama3.2 default) │
                    └────────────────────────┘  └─────────────────────┘
```

## Layer Separation

1. **Presentation Layer (`frontend/`)**
   - `src/pages/` — 9 focused route views (`Auth`, `Overview`, `Campaigns`, `Analytics`, `Channels`, `Segmentation`, `AI Insights`, `Reports`, `Settings`).
   - `src/components/layout/` — Collapsible enterprise sidebar, sticky top bar, mobile drawer, and disclosure banner.
   - `src/components/ui/` — Reusable primitives (`KpiCard`, `Card`, `Badge`, `Button`, `Modal`, `Skeleton`, `ChartTooltip`, `States`).
   - `src/components/campaigns/` — Interactive CRUD modal, side-by-side comparison modal, and daily trend detail drawer.
   - `src/lib/api.ts` — Typed fetch wrapper with Bearer JWT injection, error normalization, and `Blob` download handling.
   - `src/context/` — `ThemeContext` (persisted dark/light mode), `AuthContext` (JWT session + currency/density defaults), `ToastContext`.

2. **API Layer (`backend/app/api/v1/`)**
   - Thin FastAPI routers handling HTTP concerns, query parameter parsing, Pydantic schema validation, and dependency injection (`get_db`, `get_current_user`).
   - Zero raw SQL or statistical math inside route handlers.

3. **Domain Services Layer (`backend/app/services/`)**
   - `analytics_engine.py` — Pure Pandas/NumPy KPI calculations (`CTR`, `CPC`, `CPA`, `CPM`, `CVR`, `ROAS`, `ROI`, `AOV`, `Budget Utilisation`), delta math, trend aggregation, conversion funnel, and rolling z-score anomaly detection.
   - `campaign_service.py` — Campaign CRUD, server-side search/filter/sort/pagination, daily trend hydration, and side-by-side comparison.
   - `channel_service.py` — Platform aggregations across Google Ads, Meta Ads, LinkedIn Ads, Organic Search, and Email Marketing plus monthly pivots.
   - `dashboard_service.py` — Orchestrates KPI deltas, trends, channels, recent campaigns, and open AI insights for `/dashboard/summary` and `/analytics/overview`.
   - `segmentation_service.py` — RFM scoring (1–5 quantiles), log-scaled `StandardScaler`, Scikit-learn `KMeans`, Silhouette evaluation curve (`k=2..6`), and PCA 2D projection.
   - `ai_insights_service.py` — Evidence-backed statistical/business-rule detector, budget reallocation optimizer, and optional Ollama narrative enhancer with strict fallback guarantees.
   - `report_service.py` — Formula-injection-safe UTF-8 CSV generator and landscape A4 ReportLab executive PDF renderer with embedded Matplotlib charts.
   - `auth_service.py` — Bcrypt authentication, registration, profile/preferences management, and password rotation.

4. **Core & Security Layer (`backend/app/core/`)**
   - `config.py` — Pydantic `BaseSettings` reading `.env`; refuses non-PostgreSQL `DATABASE_URL` in normal operation.
   - `database.py` — Pooled SQLAlchemy 2.x engine (`pool_pre_ping=True`, `pool_size=10`, `max_overflow=20`).
   - `security.py` — `bcrypt` password hashing, HS256 JWT tokens, control-character sanitization, CSV formula-injection neutralization.
   - `logging.py` — Structured single-line JSON logs with `X-Request-ID`, method, path, status code, and latency (`duration_ms`).

5. **Data Persistence Layer (`backend/app/models/`, `backend/alembic/`, `database/`)**
   - PostgreSQL 14 (local dev cluster via `database/init_local_pg.ps1`) or PostgreSQL 16 (via `docker-compose.yml`).
   - Schema changes are versioned strictly through Alembic (`0001_initial_schema`).

## Key Architectural Decisions

- **Strict PostgreSQL policy**: MarketIQ never silently falls back to SQLite or in-memory storage. Config validation fails fast if a non-PostgreSQL URL is supplied.
- **Zero-fabrication AI contract**: Even when local Ollama is connected, the LLM only refines the `recommendation` prose using pre-computed factual summaries — numeric KPIs and `evidence` JSON always come strictly from PostgreSQL.
- **Code splitting**: Vite manual chunks separate `react`, `recharts`, and `framer-motion` bundles so every chunk remains under 500 kB.
