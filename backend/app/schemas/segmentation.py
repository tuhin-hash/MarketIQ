"""Customer segmentation (RFM + K-Means) schemas."""

from pydantic import BaseModel


class SegmentSummary(BaseModel):
    cluster_id: int
    label: str
    color: str
    customer_count: int
    share_pct: float
    avg_recency_days: float
    avg_frequency: float
    avg_monetary: float
    total_revenue: float
    revenue_share_pct: float
    avg_rfm_score: float
    description: str
    recommended_action: str


class CustomerScatterPoint(BaseModel):
    customer_id: int
    customer_code: str
    full_name: str
    region: str
    loyalty_tier: str
    acquisition_channel: str
    recency_days: int
    frequency: int
    monetary: float
    rfm_score: str
    segment_label: str
    cluster_id: int
    pca_x: float
    pca_y: float


class SegmentationResponse(BaseModel):
    n_clusters: int
    optimal_k_recommended: int
    silhouette_score: float
    total_customers: int
    customers_with_orders: int
    total_transactions: int
    total_customer_revenue: float
    reference_date: str
    segments: list[SegmentSummary]
    scatter_sample: list[CustomerScatterPoint]
    recency_distribution: list[dict]
    frequency_distribution: list[dict]
    monetary_distribution: list[dict]
    elbow_metrics: list[dict]
    channel_segment_matrix: list[dict]
    top_customers: list[CustomerScatterPoint]
    methodology_note: str
