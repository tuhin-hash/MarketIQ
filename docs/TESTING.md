# MarketIQ — Testing Strategy & Results

## Test Suites

### 1. Backend (`Pytest` against live PostgreSQL `marketiq_test_db`)
Located in `backend/tests/`:

| File | Coverage |
| --- | --- |
| `test_analytics_engine.py` (8 tests) | Exact KPI math (`CTR`, `CPC`, `CPA`, `CPM`, `CVR`, `ROAS`, `ROI`, `AOV`, `Budget Utilisation`), division-by-zero / `NaN` guards, negative ROI loss cases, tier classification, deltas, daily/monthly trend aggregation, conversion funnel, z-score anomaly detection |
| `test_database.py` (4 tests) | All 8 normalized PostgreSQL tables exist, seeded volume guarantees (`>=20` campaigns, `>=500` customers, `>=3000` metrics), date check constraint enforcement, funnel check constraint (`clicks <= impressions`) |
| `test_segmentation.py` (2 tests) | Scikit-learn RFM + K-Means output integrity, cluster count conservation, Silhouette score `> 0.25`, variable `k` (`k=5`) support |
| `test_ai_insights.py` (2 tests) | Deterministic fallback when Ollama unreachable, mocked Ollama JSON narrative refinement preserving factual structure |
| `test_api_integration.py` (6 tests) | Health check, JWT 401 enforcement, dashboard/analytics read paths, full campaign CRUD + search/filter + compare + delete lifecycle, segmentation, insights generate & status update, CSV & PDF binary export + history round-trip, settings profile/preferences persistence |

Run backend tests:
```bash
cd backend
python -m pytest -v
```

**Verified result**: `22 passed, 0 failed` against PostgreSQL 14.23 (`marketiq_test_db`).

### 2. Frontend (`Vitest` + React Testing Library)
Located in `frontend/src/__tests__/`:

| File | Coverage |
| --- | --- |
| `format.test.ts` (2 tests) | Currency/compact formatting, null safety, percentages, ROAS, numbers |
| `KpiCard.test.tsx` (2 tests) | Value rendering, positive delta badges, null delta sublabel fallback |
| `OverviewPage.test.tsx` (1 test) | Async dashboard summary rendering, KPI cards, campaigns & AI insights preview |
| `CampaignsPage.test.tsx` (1 test) | Campaign table rendering, ROAS badges, New Campaign button |
| `InsightsPage.test.tsx` (1 test) | Fallback engine banner, actionable insight cards, Mark Applied action |

Run frontend tests & production build check:
```bash
cd frontend
npm test
npm run build
```

**Verified result**: `5 test files passed, 7 passed, 0 failed`; `tsc -b && vite build` succeeded with 0 TypeScript errors and code-split bundles all under 500 kB.

### 3. End-to-End Browser Verification
Verified interactively at `1440×900` desktop viewport via headless/built-in browser QA across all 9 routes:
- Zero failed network requests and zero console errors.
- Confirmed dark & light themes, interactive Recharts rendering, date range filters, campaign Create → Edit → Compare → Delete lifecycle, `k=4`/`k=5` segmentation switching, AI insights filtering, and CSV export + history deletion round-trip.
