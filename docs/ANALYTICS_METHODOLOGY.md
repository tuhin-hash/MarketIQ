# MarketIQ — Analytics Methodology

All analytics calculations live in [`backend/app/services/analytics_engine.py`](../backend/app/services/analytics_engine.py) and [`backend/app/services/segmentation_service.py`](../backend/app/services/segmentation_service.py).

## 1. Core Marketing KPI Formulas

| Metric | Formula | Unit | Zero-Denominator Behaviour |
| --- | --- | --- | --- |
| **CTR** | `(Clicks / Impressions) × 100` | `%` | Returns `null` when `Impressions <= 0` |
| **CPC** | `Advertising Spend / Clicks` | currency | Returns `null` when `Clicks <= 0` |
| **CPA** | `Advertising Spend / Conversions` | currency | Returns `null` when `Conversions <= 0` |
| **CPM** | `(Advertising Spend / Impressions) × 1000` | currency | Returns `null` when `Impressions <= 0` |
| **Conversion Rate (CVR)** | `(Conversions / Clicks) × 100` | `%` | Returns `null` when `Clicks <= 0` |
| **ROAS** | `Revenue / Advertising Spend` | `x` | Returns `null` when `Spend <= 0` |
| **ROI** | `((Revenue - Advertising Spend) / Advertising Spend) × 100` | `%` | Returns `null` when `Spend <= 0` |
| **AOV** | `Revenue / Conversions` | currency | Returns `null` when `Conversions <= 0` |
| **Budget Utilisation** | `(Advertising Spend / Budget) × 100` | `%` | Returns `null` when `Budget <= 0` |

Missing values, `NaN`, and `Infinity` are sanitized before JSON serialization so no broken charts or misleading `0.00%` ratios are ever displayed.

## 2. Period-over-Period Deltas

When a date range `[start, end]` spanning `D` days is selected on the Overview Dashboard, MarketIQ compares aggregated KPIs against the immediately preceding `D`-day window `[start - D, start - 1]`. Percentage change is computed as:

```
delta_pct = ((current - previous) / |previous|) × 100
```

## 3. Campaign Performance Tiering

Relative to each campaign's `target_roas` (`baseline = max(target_roas, 1.0)`):
- **Top**: `ROAS / baseline >= 1.35`
- **Strong**: `1.00 <= ROAS / baseline < 1.35`
- **Average**: `0.72 <= ROAS / baseline < 1.00`
- **Underperforming**: `ROAS / baseline < 0.72` (or `null` with `spend > 0`)
- **No Data**: `spend == 0`

## 4. Statistical Anomaly Detection

For every campaign with at least 14 days of history, MarketIQ computes mean (`μ`) and population standard deviation (`σ`) across `ROAS`, `CTR`, `CPA`, and `Spend`. Observations in the most recent 21 days with `|z| = |(x - μ) / σ| >= 2.4` are surfaced as operational spikes or drops for investigation.

## 5. Conversion Funnel

1. **Impressions** → actual DB sum
2. **Clicks** → actual DB sum (`CTR` step rate)
3. **Engaged Sessions (est.)** → directional estimate at `62%` of clicks
4. **Conversions** → actual DB sum

Bar widths on the UI use logarithmic scaling for visual clarity across multi-million impression funnels.

## 6. RFM Analysis & K-Means Customer Segmentation

Using only `completed` orders from `customer_transactions`:
1. **Recency (R)**: Days between reference date (`max(transaction_date) + 1`) and customer's latest order (lower = better).
2. **Frequency (F)**: Count of unique `order_code`s per customer.
3. **Monetary (M)**: Total completed order revenue per customer.
4. **Quantile Scoring**: `pd.qcut` assigns 1–5 scores for R (reversed), F, and M, creating interpretable codes such as `555`.
5. **Pre-processing**: `log1p` transforms skewed `Frequency` and `Monetary` distributions; `StandardScaler` standardizes all three dimensions (`μ=0, σ=1`).
6. **Clustering**: Scikit-learn `KMeans(n_clusters=k, random_state=42, n_init=15)` supports interactive `k ∈ {3, 4, 5, 6}`.
7. **Validation**: Evaluates `inertia` and `silhouette_score` across `k = 2..6`, flagging the highest-scoring `k >= 3`.
8. **Visualization**: 2-component PCA projects the 3D standardized RFM space into interactive 2D cluster scatter coordinates.
9. **Business Labeling**: Deterministic composite health score (`0.35 R + 0.30 F + 0.35 M`) maps clusters consistently to `Champions`, `Loyal Customers`, `High-Potential Growth`, `Occasional Shoppers`, `At-Risk High Value`, and `Dormant / Hibernating`.
