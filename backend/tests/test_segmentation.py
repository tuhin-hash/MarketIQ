"""Tests for Scikit-learn RFM + K-Means customer segmentation."""

from sqlalchemy.orm import Session

from app.services.segmentation_service import run_customer_segmentation


def test_rfm_kmeans_segmentation_structure(db_session: Session):
    result = run_customer_segmentation(db_session, n_clusters=4)
    assert result["n_clusters"] == 4
    assert result["total_customers"] >= 500
    assert result["customers_with_orders"] >= 500
    assert len(result["segments"]) == 4
    assert -1.0 <= result["silhouette_score"] <= 1.0
    assert result["silhouette_score"] > 0.25  # meaningfully separated cohorts
    assert sum(s["customer_count"] for s in result["segments"]) == result["customers_with_orders"]
    assert len(result["scatter_sample"]) > 50
    assert len(result["elbow_metrics"]) >= 4
    assert len(result["top_customers"]) == 10


def test_rfm_supports_variable_k(db_session: Session):
    result_5 = run_customer_segmentation(db_session, n_clusters=5)
    assert len(result_5["segments"]) == 5
