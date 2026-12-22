# MarketIQ — AI-Powered Marketing Analytics Platform

<div align="center">

**An enterprise-grade, full-stack marketing intelligence platform for monitoring, analysing, segmenting, and optimising multi-channel digital advertising campaigns.**

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.168-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%20%2F%2016-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Scikit-learn](https://img.shields.io/badge/Scikit--learn-K--Means%20%2B%20RFM-F7931E?style=flat-square&logo=scikitlearn&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-22%20Pytest%20%7C%207%20Vitest-10B981?style=flat-square)

</div>

> **Synthetic Demonstration Data Notice:** All campaign metrics, channel figures, customers, and purchase transactions in MarketIQ are **synthetic demonstration records** persisted in PostgreSQL (`24` campaigns, `4,008` daily metric rows, `600` customers, `3,076` transactions). No live Google Ads, Meta Ads, or LinkedIn Ads API integrations are claimed or required to run the platform.

---

## Key Features

- **Executive Overview Dashboard** — Live KPI tracking (`Total Spend`, `Total Revenue`, `Blended ROAS`, `Conversions`, `Conversion Rate`, `Impressions`, `Clicks`, `Average CTR`, `Average CPC`), period-over-period deltas (`30D` / `90D` / `6M` / `All Time`), revenue vs. spend area trends, channel mix donut, ROAS comparison bar chart, top campaigns table, and key AI business insights.
- **Full Campaign Management (CRUD)** — Create, edit, and delete campaigns persisted directly in PostgreSQL, server-side search/filter by platform, status, and date range, sortable metrics table, pagination, interactive daily-trend detail drawer, and side-by-side comparison modal (`2–5` campaigns with winner highlights).
- **Precision Marketing Analytics Engine** — Division-by-zero & `NaN`-safe Pandas/NumPy calculations for **CTR**, **CPC**, **CPA**, **CPM**, **Conversion Rate**, **ROAS**, **ROI**, **AOV**, and **Budget Utilisation**; daily/weekly/monthly trend aggregation; conversion funnel; budget pacing tracker; and **rolling z-score anomaly detection** (`|z| ≥ 2.4`).
- **Cross-Channel Performance** — Unified analysis across **Google Ads**, **Meta Ads**, **LinkedIn Ads**, **Organic Search**, and **Email Marketing**, highlighting spend share vs. revenue share, monthly revenue trends, and a complete platform efficiency matrix.
- **ML Customer Segmentation (RFM + K-Means)** — Scikit-learn K-Means clustering (`k = 3..6`) on standardized Recency, `log1p(Frequency)`, and `log1p(Monetary)` features with live **Silhouette score validation**, elbow evaluation curve, PCA 2D scatter plot, R/F/M distributions, channel × segment insights, and actionable retention playbooks.
- **AI Marketing Insights (Ollama + Deterministic Fallback)** — Evidence-backed recommendations detecting critical underperforming campaigns, high-ROAS winners, creative/CTR fatigue, cross-channel budget reallocation opportunities, owned-channel leverage, and statistical anomalies. Seamlessly integrates with a local **Ollama** model (`llama3.2` by default) and transparently falls back to a deterministic analytics engine without fabricating metrics.
- **CSV & Executive PDF Reporting** — Interactive live report preview (`Campaign Performance`, `Channel Performance`, `ROI & ROAS Summary`, `Date-Range Executive`), formula-injection-safe UTF-8 CSV exports, styled landscape A4 ReportLab PDF reports with embedded Matplotlib charts, and persisted `report_history` with instant re-download.
- **Settings, Auth & Theme System** — Bcrypt-hashed JWT authentication (`register` / `login` / `me` / password rotation), profile management, **Deep Navy Dark** and **Executive Light** themes, multi-currency display (`USD`, `INR`, `EUR`, `GBP`), default date range, compact tables, and live PostgreSQL + AI engine health diagnostics.

---

## Screenshots

### Overview Dashboard (Dark & Light Themes)
| Deep Navy Dark Mode | Executive Light Mode |
| :---: | :---: |
| ![Overview Dark](docs/screenshots/02-overview-dark.png) | ![Overview Light](docs/screenshots/03-overview-light.png) |

### Campaign Management & Analytics
| Campaigns (Dark) | Marketing Analytics (Dark) |
| :---: | :---: |
| ![Campaigns Dark](docs/screenshots/04-campaigns-dark.png) | ![Analytics Dark](docs/screenshots/06-analytics-dark.png) |

| Campaigns (Light) | Marketing Analytics (Light) |
| :---: | :---: |
| ![Campaigns Light](docs/screenshots/05-campaigns-light.png) | ![Analytics Light](docs/screenshots/07-analytics-light.png) |

### Channel Performance & ML Customer Segmentation
| Channel Performance | RFM + K-Means Segmentation |
| :---: | :---: |
| ![Channels Dark](docs/screenshots/08-channels-dark.png) | ![Segmentation Dark](docs/screenshots/09-segmentation-dark.png) |

### AI Insights, Reports & Settings
| AI Insights (Dark) | AI Insights (Light) |
| :---: | :---: |
| ![Insights Dark](docs/screenshots/10-insights-dark.png) | ![Insights Light](docs/screenshots/11-insights-light.png) |

| Reports & PDF/CSV Exports | Settings & System Health |
| :---: | :---: |
| ![Reports Dark](docs/screenshots/12-reports-dark.png) | ![Settings Dark](docs/screenshots/13-settings-dark.png) |

### Sign-In & Responsive Mobile Layout
| Enterprise Sign-In | Mobile Responsive (`390×844`) |
| :---: | :---: |
| ![Login Dark](docs/screenshots/01-login-dark.png) | ![Overview Mobile](docs/screenshots/14-overview-mobile.png) |

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 5, Tailwind CSS 3, Recharts, Framer Motion, Lucide React, React Router 6 |
| **Backend** | Python 3.12+ (tested 3.14), FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic, Uvicorn, PyJWT, bcrypt |
| **Database** | PostgreSQL 14 / 16 (8 normalised tables, FK integrity, check constraints, composite indexes) |
| **Analytics & AI** | Pandas, NumPy, Scikit-learn (`KMeans`, `StandardScaler`, `PCA`, `silhouette_score`), SciPy, optional local Ollama |
| **Exports** | Formula-safe UTF-8 CSV, ReportLab PDF + Matplotlib charts |
| **Testing & DevOps** | Pytest, Vitest, React Testing Library, Docker Compose, Git & GitHub |

---

## Project Architecture

```text
MarketIQ/
├── backend/
│   ├── alembic/                  # Versioned PostgreSQL migrations (0001_initial_schema)
│   ├── app/
│   │   ├── api/v1/               # Thin REST routers (auth, dashboard, campaigns, analytics, channels, segmentation, insights, reports, settings, health)
│   │   ├── core/                 # Config, PostgreSQL pooling, bcrypt/JWT security, structured JSON logging
│   │   ├── models/               # 8 SQLAlchemy ORM models
│   │   ├── schemas/              # Pydantic v2 request/response contracts
│   │   ├── services/             # Pure analytics math, CRUD, RFM/K-Means, AI insights, CSV/PDF reports
│   │   ├── seed/                 # Idempotent calibrated synthetic dataset generator
│   │   └── main.py               # FastAPI app factory, CORS, headers, error handlers
│   ├── tests/                    # 22 Pytest unit, DB, ML, AI & API integration tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/           # Layout shell, reusable UI primitives, Campaign modals/drawer
│   │   ├── context/              # ThemeContext, AuthContext, ToastContext
│   │   ├── lib/                  # Typed API client, currency/number formatters
│   │   ├── pages/                # 9 full views (Auth + 8 dashboard sections)
│   │   └── __tests__/            # Vitest + React Testing Library specs
│   └── package.json
├── database/
│   ├── init_local_pg.ps1         # Isolated local PostgreSQL 14 cluster helper (reads .env)
│   └── schema.sql                # Reference DDL mirroring Alembic 0001
├── docs/
│   ├── screenshots/              # Verified application captures (dark, light, mobile)
│   ├── ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── API_DOCUMENTATION.md
│   ├── ANALYTICS_METHODOLOGY.md
│   ├── AI_FEATURES.md
│   ├── SETUP_GUIDE.md
│   └── TESTING.md
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Quick Start (Local Development)

### 1. Clone & Configure Environment

```powershell
git clone https://github.com/tuhin-hash/MarketIQ.git
cd MarketIQ
Copy-Item .env.example .env
```

Fill in `.env` with a strong `POSTGRES_PASSWORD`, `SECRET_KEY` (`python -c "import secrets; print(secrets.token_urlsafe(48))"`), and `DEMO_USER_PASSWORD`. **Never commit `.env`.**

### 2. Start PostgreSQL

Either point `DATABASE_URL` / `TEST_DATABASE_URL` to your existing PostgreSQL server, or use the isolated local cluster helper:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\init_local_pg.ps1 -Action start
```

### 3. Migrate, Seed & Run Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

alembic upgrade head
python -m app.seed.seed_data
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- **Backend API**: `http://127.0.0.1:8000/api/v1`
- **Swagger UI**: `http://127.0.0.1:8000/docs`

### 4. Run Frontend

```powershell
cd frontend
npm install
npm run dev
```

- **Frontend App**: `http://127.0.0.1:5173`

### 5. Docker Compose (Alternative)

```bash
cp .env.example .env
# Update secrets in .env first
docker compose up --build
```

---

## Demo Account Access

The seed script creates a **synthetic local analyst account** using values from your `.env` (no production secrets are committed in source control):

- **Email**: value of `DEMO_USER_EMAIL` in `.env` (default: `demo@marketiq.io`)
- **Password**: value of `DEMO_USER_PASSWORD` configured in your local `.env`
- Alternatively, click **Create an account** on the sign-in screen to register any new analyst account directly in PostgreSQL.

---

## Testing

```bash
# Backend (22 tests against live PostgreSQL marketiq_test_db)
cd backend
python -m pytest -v

# Frontend (7 tests + TypeScript & Vite production build)
cd frontend
npm test
npm run build
```

---

## Core API Endpoints

| Area | Key Endpoints |
| --- | --- |
| **Health & Auth** | `GET /api/v1/health`, `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET /api/v1/auth/me` |
| **Overview & Analytics** | `GET /api/v1/dashboard/summary`, `GET /api/v1/analytics/overview`, `GET /api/v1/channels` |
| **Campaigns** | `GET/POST /api/v1/campaigns`, `GET/PUT/DELETE /api/v1/campaigns/{id}`, `POST /api/v1/campaigns/compare` |
| **Segmentation (ML)** | `GET /api/v1/segmentation?n_clusters=4` |
| **AI Insights** | `GET /api/v1/insights`, `POST /api/v1/insights/generate`, `PATCH /api/v1/insights/{id}/status` |
| **Reports** | `GET /api/v1/reports/preview`, `POST /api/v1/reports/export`, `GET /api/v1/reports/history`, `GET /api/v1/reports/history/{id}/download` |
| **Settings** | `PUT /api/v1/settings/profile`, `PUT /api/v1/settings/preferences`, `PUT /api/v1/settings/password`, `GET /api/v1/settings/app-info` |

Full details in [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md).

---

## Further Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System design and layer separation
- [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) — Normalized schema, ERD, constraints & seed volumes
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — Complete REST endpoint reference
- [`docs/ANALYTICS_METHODOLOGY.md`](docs/ANALYTICS_METHODOLOGY.md) — KPI formulas, anomaly detection & RFM/K-Means math
- [`docs/AI_FEATURES.md`](docs/AI_FEATURES.md) — Ollama integration & deterministic fallback design
- [`docs/SETUP_GUIDE.md`](docs/SETUP_GUIDE.md) — Step-by-step local & Docker deployment guide
- [`docs/TESTING.md`](docs/TESTING.md) — Test coverage & verified QA outcomes
