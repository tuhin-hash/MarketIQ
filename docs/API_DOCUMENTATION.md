# MarketIQ — API Documentation

Interactive OpenAPI / Swagger documentation is served live by FastAPI at:
- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON**: `http://127.0.0.1:8000/openapi.json`

Base prefix: `/api/v1`

## Authentication

All endpoints except `/health`, `/auth/login`, and `/auth/register` require a valid Bearer JWT:

```http
Authorization: Bearer <access_token>
```

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Service, PostgreSQL & Ollama connectivity status |
| `POST` | `/api/v1/auth/register` | Public | Create analyst user account and return JWT |
| `POST` | `/api/v1/auth/login` | Public | Authenticate with email/password and return JWT |
| `GET` | `/api/v1/auth/me` | Bearer | Current authenticated user profile & preferences |

## Dashboard & Analytics

| Method | Endpoint | Query Params | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/dashboard/summary` | `start_date`, `end_date`, `channel_id` | 9 KPI deltas, trends, channel breakdown, recent campaigns & open AI insights |
| `GET` | `/api/v1/analytics/overview` | `start_date`, `end_date`, `channel_id`, `granularity` (`daily`\|`weekly`\|`monthly`) | Full KPIs, time series, conversion funnel, campaign comparison, budget pacing, z-score anomalies & formula reference |
| `GET` | `/api/v1/channels` | `start_date`, `end_date` | Platform metrics for all 5 channels, spend/revenue shares & monthly trendlines |

## Campaign Management

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/campaigns` | Paginated campaign list with `search`, `channel_id`, `status`, `start_date`, `end_date`, `sort_by`, `sort_dir`, `page`, `page_size` |
| `POST` | `/api/v1/campaigns` | Create campaign (optional day-1 baseline metrics validated so `impressions >= clicks >= conversions`) |
| `GET` | `/api/v1/campaigns/{id}` | Full campaign detail including daily metric series |
| `PUT` | `/api/v1/campaigns/{id}` | Update campaign fields with date & channel validation |
| `DELETE` | `/api/v1/campaigns/{id}` | Permanently delete campaign and cascaded daily metrics |
| `POST` | `/api/v1/campaigns/compare` | Compare 2–5 campaign IDs side by side and highlight winners (ROAS, revenue, CTR, lowest CPA) |

## Customer Segmentation (ML)

| Method | Endpoint | Query Params | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/segmentation` | `n_clusters` (`3`–`6`, default `4`) | Computes live RFM scores, K-Means clusters, Silhouette curve (`k=2..6`), PCA 2D scatter points, histograms, channel×segment matrix & top 10 customers |

## AI Marketing Insights

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/insights` | List persisted insights with optional `category`, `severity`, `status` filters + engine status + budget reallocation plan |
| `POST` | `/api/v1/insights/generate` | Re-run statistical detection, optionally refine recommendations via local Ollama (`use_ollama`), and persist new open insights |
| `PATCH` | `/api/v1/insights/{id}/status` | Mark an insight as `open`, `applied`, or `dismissed` |

## Reports & Exports

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/reports/preview` | Preview structured table & KPI totals for `campaign_performance`, `channel_performance`, `roi_summary`, or `date_range_executive` |
| `POST` | `/api/v1/reports/export` | Stream CSV (`text/csv`) or PDF (`application/pdf`) download and persist `report_history` record (returns `X-Report-Id` header) |
| `GET` | `/api/v1/reports/history` | List generated report history records |
| `GET` | `/api/v1/reports/history/{id}/download` | Regenerate & download a historical report |
| `DELETE` | `/api/v1/reports/history/{id}` | Delete a report history record |

## Settings

| Method | Endpoint | Description |
| --- | --- | --- |
| `PUT` | `/api/v1/settings/profile` | Update full name, job title, and company |
| `PUT` | `/api/v1/settings/preferences` | Update theme, currency, default date range, compact tables & banner toggle |
| `PUT` | `/api/v1/settings/password` | Rotate password after verifying current bcrypt hash |
| `GET` | `/api/v1/settings/app-info` | Return version, PostgreSQL health, and AI engine status |

## Error Codes

| HTTP Code | Meaning |
| --- | --- |
| `400` | Business-rule validation error (e.g. invalid date range, wrong current password) |
| `401` | Missing, expired, or invalid JWT token / bad login credentials |
| `404` | Requested resource not found |
| `409` | Unique constraint or foreign-key conflict (e.g. duplicate email or campaign code) |
| `422` | Pydantic request validation error with field-level details |
| `500` | Unhandled database or server error (logged as structured JSON; internals redacted) |
