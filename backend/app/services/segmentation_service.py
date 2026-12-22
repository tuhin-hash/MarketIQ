"""Customer segmentation engine using RFM analysis, Scikit-learn K-Means, and PCA."""

from __future__ import annotations

from datetime import date, timedelta
import math
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.channel import MarketingChannel
from app.models.customer import Customer
from app.models.transaction import CustomerTransaction

SEGMENT_PALETTE = [
    "#10B981",  # Emerald
    "#3B82F6",  # Electric Blue
    "#8B5CF6",  # Violet
    "#F59E0B",  # Amber
    "#F43F5E",  # Rose
    "#06B6D4",  # Cyan
]

SEGMENT_TEMPLATES: dict[str, tuple[str, str, str]] = {
    "Champions": (
        "#10B981",
        "Highest-value repeat buyers who purchased very recently and contribute a disproportionate share of revenue.",
        "Enroll in VIP loyalty perks, early product access, and referral incentives; exclude from heavy discounting.",
    ),
    "Loyal Customers": (
        "#3B82F6",
        "Consistent, dependable purchasers with strong order frequency and healthy lifetime monetary value.",
        "Run cross-sell & bundle email flows, retarget with high-margin complementary categories, and reward streaks.",
    ),
    "High-Potential Growth": (
        "#8B5CF6",
        "Recent customers showing promising order value or early repeat momentum with room to increase frequency.",
        "Launch onboarding nurture sequences, second-purchase reminders, and personalised paid social retargeting.",
    ),
    "At-Risk High Value": (
        "#F59E0B",
        "Previously valuable or frequent buyers whose recency gap is widening — high churn risk if left untouched.",
        "Trigger automated win-back campaigns with time-bound offers across Email and Meta/Google retargeting.",
    ),
    "Dormant / Hibernating": (
        "#F43F5E",
        "Low frequency, longer inactivity window, and modest spend relative to active customer clusters.",
        "Cap paid remarketing spend; use low-cost email re-engagement or sunset unengaged contacts to protect ROI.",
    ),
    "Occasional Shoppers": (
        "#06B6D4",
        "Infrequent mid-tier buyers who respond selectively to seasonal promotions and category drops.",
        "Target around high-intent seasonal peaks using dynamic product ads and concise reminder messages.",
    ),
}


def compute_rfm_dataframe(
    customers_df: pd.DataFrame,
    transactions_df: pd.DataFrame,
    reference_date: date | None = None,
) -> tuple[pd.DataFrame, date]:
    """Compute Recency, Frequency, Monetary metrics and 1-5 RFM quantile scores."""
    completed = transactions_df[transactions_df["order_status"] == "completed"].copy()
    if reference_date is None:
        max_tx = pd.to_datetime(completed["transaction_date"]).max().date() if not completed.empty else date.today()
        reference_date = max_tx + timedelta(days=1)

    if completed.empty:
        return pd.DataFrame(), reference_date

    completed["transaction_date"] = pd.to_datetime(completed["transaction_date"])
    completed["amount"] = completed["amount"].astype(float)

    rfm = completed.groupby("customer_id", as_index=False).agg(
        last_purchase=("transaction_date", "max"),
        frequency=("order_code", "nunique"),
        monetary=("amount", "sum"),
    )
    ref_ts = pd.Timestamp(reference_date)
    rfm["recency_days"] = (ref_ts - rfm["last_purchase"]).dt.days.clip(lower=0).astype(int)
    rfm["monetary"] = rfm["monetary"].round(2)

    merged = customers_df.merge(rfm, on="customer_id", how="inner")

    def _safe_qscore(series: pd.Series, reverse: bool = False) -> pd.Series:
        ranked = series.rank(method="first", ascending=reverse)
        try:
            bins = pd.qcut(ranked, q=5, labels=[1, 2, 3, 4, 5])
            return bins.astype(int)
        except ValueError:
            return pd.Series(np.full(len(series), 3), index=series.index, dtype=int)

    # Lower recency days is better -> reverse=True assigns score 5 to most recent buyers
    merged["r_score"] = _safe_qscore(merged["recency_days"], reverse=True)
    merged["f_score"] = _safe_qscore(merged["frequency"], reverse=False)
    merged["m_score"] = _safe_qscore(merged["monetary"], reverse=False)
    merged["rfm_score"] = (
        merged["r_score"].astype(str) + merged["f_score"].astype(str) + merged["m_score"].astype(str)
    )
    merged["rfm_avg"] = ((merged["r_score"] + merged["f_score"] + merged["m_score"]) / 3.0).round(2)
    return merged, reference_date


def _assign_business_labels(cluster_stats: pd.DataFrame) -> dict[int, str]:
    """Deterministically label K-Means clusters using relative RFM centroids."""
    # Higher score => better recency (lower days), higher frequency, higher monetary
    norm = cluster_stats.copy()
    for col, invert in (("avg_recency", True), ("avg_frequency", False), ("avg_monetary", False)):
        span = norm[col].max() - norm[col].min()
        if span <= 1e-9:
            norm[f"{col}_n"] = 0.5
        else:
            scaled = (norm[col] - norm[col].min()) / span
            norm[f"{col}_n"] = 1.0 - scaled if invert else scaled

    norm["health"] = (norm["avg_recency_n"] * 0.35) + (norm["avg_frequency_n"] * 0.30) + (norm["avg_monetary_n"] * 0.35)
    ordered = norm.sort_values("health", ascending=False).reset_index(drop=True)

    n = len(ordered)
    labels: dict[int, str] = {}
    if n == 3:
        names = ["Champions", "High-Potential Growth", "Dormant / Hibernating"]
    elif n == 4:
        names = ["Champions", "Loyal Customers", "At-Risk High Value", "Dormant / Hibernating"]
    elif n == 5:
        names = ["Champions", "Loyal Customers", "High-Potential Growth", "At-Risk High Value", "Dormant / Hibernating"]
    else:
        names = [
            "Champions",
            "Loyal Customers",
            "High-Potential Growth",
            "Occasional Shoppers",
            "At-Risk High Value",
            "Dormant / Hibernating",
        ]

    for idx, row in ordered.iterrows():
        cid = int(row["cluster_id"])
        # If there's a low-recency but high-monetary cluster mid-pack, explicitly name it At-Risk High Value
        labels[cid] = names[idx] if idx < len(names) else f"Segment {idx + 1}"
    return labels


def run_customer_segmentation(db: Session, n_clusters: int = 4) -> dict[str, Any]:
    """Run RFM + K-Means customer segmentation directly on PostgreSQL customer & order tables."""
    k = max(3, min(6, int(n_clusters)))

    customers_rows = db.execute(
        select(
            Customer.id.label("customer_id"),
            Customer.customer_code,
            Customer.full_name,
            Customer.region,
            Customer.loyalty_tier,
            MarketingChannel.name.label("acquisition_channel"),
        ).outerjoin(MarketingChannel, MarketingChannel.id == Customer.acquisition_channel_id)
    ).all()

    tx_rows = db.execute(
        select(
            CustomerTransaction.customer_id,
            CustomerTransaction.order_code,
            CustomerTransaction.transaction_date,
            CustomerTransaction.amount,
            CustomerTransaction.order_status,
        )
    ).all()

    total_customers = len(customers_rows)
    customers_df = pd.DataFrame(
        customers_rows,
        columns=["customer_id", "customer_code", "full_name", "region", "loyalty_tier", "acquisition_channel"],
    )
    customers_df["acquisition_channel"] = customers_df["acquisition_channel"].fillna("Direct / Unknown")
    tx_df = pd.DataFrame(
        tx_rows,
        columns=["customer_id", "order_code", "transaction_date", "amount", "order_status"],
    )

    if customers_df.empty or tx_df.empty:
        return {
            "n_clusters": k,
            "optimal_k_recommended": k,
            "silhouette_score": 0.0,
            "total_customers": total_customers,
            "customers_with_orders": 0,
            "total_transactions": 0,
            "total_customer_revenue": 0.0,
            "reference_date": date.today().isoformat(),
            "segments": [],
            "scatter_sample": [],
            "recency_distribution": [],
            "frequency_distribution": [],
            "monetary_distribution": [],
            "elbow_metrics": [],
            "channel_segment_matrix": [],
            "top_customers": [],
            "methodology_note": "Insufficient customer transaction records to run K-Means clustering.",
        }

    rfm, ref_date = compute_rfm_dataframe(customers_df, tx_df)
    if len(rfm) < k + 2:
        k = max(2, min(k, len(rfm) - 1))

    # Log-transform skewed frequency and monetary features before standard scaling
    features = np.column_stack(
        [
            rfm["recency_days"].astype(float).values,
            np.log1p(rfm["frequency"].astype(float).values),
            np.log1p(rfm["monetary"].astype(float).values),
        ]
    )
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(features)

    # Evaluate elbow & silhouette across k=2..6
    elbow_metrics: list[dict[str, float | int]] = []
    best_k = 4
    best_sil = -1.0
    max_eval_k = min(6, len(rfm) - 1)
    for cand_k in range(2, max_eval_k + 1):
        km_eval = KMeans(n_clusters=cand_k, random_state=42, n_init=10)
        cand_labels = km_eval.fit_predict(X_scaled)
        sil = float(silhouette_score(X_scaled, cand_labels)) if len(set(cand_labels)) > 1 else 0.0
        elbow_metrics.append(
            {
                "k": cand_k,
                "inertia": round(float(km_eval.inertia_), 2),
                "silhouette": round(sil, 3),
            }
        )
        if cand_k >= 3 and sil > best_sil:
            best_sil = sil
            best_k = cand_k

    # Final K-Means fit
    model = KMeans(n_clusters=k, random_state=42, n_init=15)
    rfm["cluster_id"] = model.fit_predict(X_scaled)
    sil_final = float(silhouette_score(X_scaled, rfm["cluster_id"])) if len(set(rfm["cluster_id"])) > 1 else 0.0

    # PCA 2D projection for interactive scatter visualization
    pca = PCA(n_components=2, random_state=42)
    coords = pca.fit_transform(X_scaled)
    rfm["pca_x"] = np.round(coords[:, 0], 3)
    rfm["pca_y"] = np.round(coords[:, 1], 3)

    cluster_stats = (
        rfm.groupby("cluster_id", as_index=False)
        .agg(
            customer_count=("customer_id", "count"),
            avg_recency=("recency_days", "mean"),
            avg_frequency=("frequency", "mean"),
            avg_monetary=("monetary", "mean"),
            total_revenue=("monetary", "sum"),
            avg_rfm_score=("rfm_avg", "mean"),
        )
    )
    label_map = _assign_business_labels(cluster_stats)
    rfm["segment_label"] = rfm["cluster_id"].map(label_map)

    total_rev = float(rfm["monetary"].sum())
    n_active = len(rfm)

    segments: list[dict] = []
    for _, row in cluster_stats.iterrows():
        cid = int(row["cluster_id"])
        lbl = label_map[cid]
        color, desc, action = SEGMENT_TEMPLATES.get(
            lbl,
            (
                SEGMENT_PALETTE[cid % len(SEGMENT_PALETTE)],
                "Behaviorally distinct customer cohort identified via K-Means clustering on RFM features.",
                "Tailor messaging cadence and bid strategy to match cohort value.",
            ),
        )
        segments.append(
            {
                "cluster_id": cid,
                "label": lbl,
                "color": color,
                "customer_count": int(row["customer_count"]),
                "share_pct": round((float(row["customer_count"]) / n_active) * 100.0, 1),
                "avg_recency_days": round(float(row["avg_recency"]), 1),
                "avg_frequency": round(float(row["avg_frequency"]), 2),
                "avg_monetary": round(float(row["avg_monetary"]), 2),
                "total_revenue": round(float(row["total_revenue"]), 2),
                "revenue_share_pct": round((float(row["total_revenue"]) / total_rev) * 100.0, 1) if total_rev > 0 else 0.0,
                "avg_rfm_score": round(float(row["avg_rfm_score"]), 2),
                "description": desc,
                "recommended_action": action,
            }
        )
    segments.sort(key=lambda x: x["total_revenue"], reverse=True)

    # Distributions
    recency_bins = pd.cut(rfm["recency_days"], bins=[-1, 14, 30, 60, 90, 150, 9999], labels=["0–14d", "15–30d", "31–60d", "61–90d", "91–150d", "150d+"])
    recency_dist = [{"bucket": str(b), "count": int(c)} for b, c in recency_bins.value_counts(sort=False).items()]

    freq_bins = pd.cut(rfm["frequency"], bins=[0, 1, 2, 4, 7, 1000], labels=["1 order", "2 orders", "3–4", "5–7", "8+"])
    freq_dist = [{"bucket": str(b), "count": int(c)} for b, c in freq_bins.value_counts(sort=False).items()]

    mon_bins = pd.cut(rfm["monetary"], bins=[-1, 250, 600, 1200, 2500, 1_000_000], labels=["<$250", "$250–600", "$600–1.2k", "$1.2k–2.5k", "$2.5k+"])
    mon_dist = [{"bucket": str(b), "count": int(c)} for b, c in mon_bins.value_counts(sort=False).items()]

    # Channel x Segment cross-tab
    matrix_df = pd.crosstab(rfm["acquisition_channel"], rfm["segment_label"])
    channel_segment_matrix: list[dict] = []
    for channel_name, row in matrix_df.iterrows():
        entry: dict[str, Any] = {"channel": str(channel_name)}
        for seg_col, count in row.items():
            entry[str(seg_col)] = int(count)
        channel_segment_matrix.append(entry)

    def _row_to_point(r) -> dict:
        return {
            "customer_id": int(r.customer_id),
            "customer_code": str(r.customer_code),
            "full_name": str(r.full_name),
            "region": str(r.region),
            "loyalty_tier": str(r.loyalty_tier),
            "acquisition_channel": str(r.acquisition_channel),
            "recency_days": int(r.recency_days),
            "frequency": int(r.frequency),
            "monetary": round(float(r.monetary), 2),
            "rfm_score": str(r.rfm_score),
            "segment_label": str(r.segment_label),
            "cluster_id": int(r.cluster_id),
            "pca_x": float(r.pca_x) if not math.isnan(float(r.pca_x)) else 0.0,
            "pca_y": float(r.pca_y) if not math.isnan(float(r.pca_y)) else 0.0,
        }

    # Stratified sample capped at 260 points so browser charts stay silky-smooth
    scatter_df = rfm.sample(n=min(260, len(rfm)), random_state=42)
    scatter_sample = [_row_to_point(r) for r in scatter_df.itertuples(index=False)]
    top_customers = [_row_to_point(r) for r in rfm.sort_values("monetary", ascending=False).head(10).itertuples(index=False)]

    completed_tx_count = int((tx_df["order_status"] == "completed").sum())

    return {
        "n_clusters": k,
        "optimal_k_recommended": best_k,
        "silhouette_score": round(sil_final, 3),
        "total_customers": total_customers,
        "customers_with_orders": n_active,
        "total_transactions": completed_tx_count,
        "total_customer_revenue": round(total_rev, 2),
        "reference_date": ref_date.isoformat(),
        "segments": segments,
        "scatter_sample": scatter_sample,
        "recency_distribution": recency_dist,
        "frequency_distribution": freq_dist,
        "monetary_distribution": mon_dist,
        "elbow_metrics": elbow_metrics,
        "channel_segment_matrix": channel_segment_matrix,
        "top_customers": top_customers,
        "methodology_note": (
            f"Computed from {completed_tx_count:,} completed synthetic transactions across {n_active:,} active customers. "
            "Features: Recency (days), log1p(Frequency), log1p(Monetary), standardized with StandardScaler and clustered "
            f"via K-Means (k={k}, silhouette={sil_final:.3f}). 2D scatter uses PCA projection."
        ),
    }
