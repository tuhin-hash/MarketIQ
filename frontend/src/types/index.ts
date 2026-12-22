export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';
export type ThemeMode = 'dark' | 'light';
export type DateRangePreset = '30d' | '90d' | '180d' | 'all';
export type CampaignStatus = 'active' | 'paused' | 'completed' | 'draft';
export type PerformanceTier = 'top' | 'strong' | 'average' | 'underperforming' | 'no_data';

export interface UserPreferences {
  theme: ThemeMode;
  currency: CurrencyCode;
  default_date_range: DateRangePreset;
  compact_tables: boolean;
  show_demo_banner: boolean;
  auto_refresh_minutes: number;
}

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  role: string;
  job_title: string;
  company: string;
  is_active: boolean;
  preferences: UserPreferences;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export interface KpiDelta {
  value: number | null;
  previous_value: number | null;
  change_pct: number | null;
}

export interface CampaignMetricsSummary {
  impressions: number;
  reach: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
  profit: number;
  ctr: number | null;
  cpc: number | null;
  cpa: number | null;
  cpm: number | null;
  conversion_rate: number | null;
  roas: number | null;
  roi: number | null;
  aov: number | null;
  budget_utilization: number | null;
}

export interface CampaignItem {
  id: number;
  code: string;
  name: string;
  channel_id: number;
  channel_name: string;
  channel_slug: string;
  channel_color: string;
  status: CampaignStatus;
  objective: string;
  target_audience: string;
  region: string;
  budget: number;
  target_roas: number;
  start_date: string;
  end_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
  performance_tier: PerformanceTier;
  metrics: CampaignMetricsSummary;
}

export interface DailyMetricPoint {
  metric_date: string;
  impressions: number;
  reach: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
  ctr: number | null;
  cpc: number | null;
  cpa: number | null;
  conversion_rate: number | null;
  roas: number | null;
}

export interface CampaignDetail extends CampaignItem {
  daily_trend: DailyMetricPoint[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ChannelPerformanceItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  brand_color: string;
  is_paid: boolean;
  data_source_note: string;
  campaigns_count: number;
  active_campaigns: number;
  budget: number;
  spend: number;
  revenue: number;
  profit: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number | null;
  cpc: number | null;
  cpa: number | null;
  cpm: number | null;
  conversion_rate: number | null;
  roas: number | null;
  roi: number | null;
  budget_utilization: number | null;
  spend_share: number;
  revenue_share: number;
}

export interface ChannelTrendPoint {
  period: string;
  values: Record<string, number>;
}

export interface ChannelsOverview {
  channels: ChannelPerformanceItem[];
  trend_revenue: ChannelTrendPoint[];
  trend_spend: ChannelTrendPoint[];
  data_disclaimer: string;
}

export interface TrendPoint extends CampaignMetricsSummary {
  period: string;
}

export interface DashboardSummary {
  start_date: string | null;
  end_date: string | null;
  total_campaigns: number;
  active_campaigns: number;
  total_budget: number;
  total_spend: KpiDelta;
  total_revenue: KpiDelta;
  impressions: KpiDelta;
  clicks: KpiDelta;
  conversions: KpiDelta;
  avg_ctr: KpiDelta;
  avg_cpc: KpiDelta;
  avg_cpa: KpiDelta;
  conversion_rate: KpiDelta;
  roas: KpiDelta;
  roi: KpiDelta;
  budget_utilization: number | null;
  trends: TrendPoint[];
  channel_breakdown: ChannelPerformanceItem[];
  recent_campaigns: CampaignItem[];
  key_insights: Array<{
    id: number;
    title: string;
    category: string;
    severity: string;
    source: string;
    summary: string;
    expected_impact: string;
    campaign_name: string | null;
    channel_name: string | null;
  }>;
  data_disclaimer: string;
}

export interface FunnelStage {
  stage: string;
  count: number;
  conversion_from_previous: number | null;
  share_of_top: number | null;
}

export interface AnomalyItem {
  metric_date: string;
  campaign_id: number;
  campaign_name: string;
  channel_name: string;
  metric: string;
  value: number;
  baseline_mean: number;
  z_score: number;
  direction: 'spike' | 'drop';
}

export interface AnalyticsOverview {
  start_date: string | null;
  end_date: string | null;
  granularity: string;
  kpis: CampaignMetricsSummary;
  trends: TrendPoint[];
  channel_comparison: ChannelPerformanceItem[];
  campaign_comparison: CampaignItem[];
  funnel: FunnelStage[];
  budget_utilization: Array<{
    campaign_id: number;
    campaign_name: string;
    code: string;
    channel_name: string;
    channel_color: string;
    status: string;
    budget: number;
    spend: number;
    remaining: number;
    utilization_pct: number;
    roas: number | null;
  }>;
  anomalies: AnomalyItem[];
  formula_reference: Array<{ metric: string; name: string; formula: string; unit: string }>;
  data_disclaimer: string;
}

export interface SegmentSummary {
  cluster_id: number;
  label: string;
  color: string;
  customer_count: number;
  share_pct: number;
  avg_recency_days: number;
  avg_frequency: number;
  avg_monetary: number;
  total_revenue: number;
  revenue_share_pct: number;
  avg_rfm_score: number;
  description: string;
  recommended_action: string;
}

export interface CustomerScatterPoint {
  customer_id: number;
  customer_code: string;
  full_name: string;
  region: string;
  loyalty_tier: string;
  acquisition_channel: string;
  recency_days: number;
  frequency: number;
  monetary: number;
  rfm_score: string;
  segment_label: string;
  cluster_id: number;
  pca_x: number;
  pca_y: number;
}

export interface SegmentationResponse {
  n_clusters: number;
  optimal_k_recommended: number;
  silhouette_score: number;
  total_customers: number;
  customers_with_orders: number;
  total_transactions: number;
  total_customer_revenue: number;
  reference_date: string;
  segments: SegmentSummary[];
  scatter_sample: CustomerScatterPoint[];
  recency_distribution: Array<{ bucket: string; count: number }>;
  frequency_distribution: Array<{ bucket: string; count: number }>;
  monetary_distribution: Array<{ bucket: string; count: number }>;
  elbow_metrics: Array<{ k: number; inertia: number; silhouette: number }>;
  channel_segment_matrix: Array<Record<string, string | number>>;
  top_customers: CustomerScatterPoint[];
  methodology_note: string;
}

export interface InsightItem {
  id: number;
  title: string;
  category: string;
  severity: 'critical' | 'warning' | 'opportunity' | 'positive' | 'info';
  status: 'open' | 'applied' | 'dismissed';
  source: 'ollama' | 'analytics_fallback';
  model_name: string | null;
  campaign_id: number | null;
  campaign_name: string | null;
  channel_id: number | null;
  channel_name: string | null;
  summary: string;
  recommendation: string;
  expected_impact: string;
  estimated_budget_delta: number | null;
  confidence: number;
  evidence: Record<string, string | number | null>;
  created_at: string;
}

export interface BudgetReallocationItem {
  campaign_id: number;
  campaign_name: string;
  channel_name: string;
  current_spend: number;
  current_roas: number | null;
  recommended_delta: number;
  projected_spend: number;
  rationale: string;
}

export interface InsightsOverview {
  engine: {
    ollama_enabled: boolean;
    ollama_reachable: boolean;
    configured_model: string;
    active_mode: 'ollama' | 'analytics_fallback';
    status_message: string;
  };
  summary_counts: Record<string, number>;
  insights: InsightItem[];
  budget_reallocation: BudgetReallocationItem[];
  disclaimer: string;
}

export interface CampaignCompareResponse {
  campaigns: CampaignItem[];
  winner_roas_id: number | null;
  winner_revenue_id: number | null;
  winner_ctr_id: number | null;
  lowest_cpa_id: number | null;
}

export type ReportType =
  | 'campaign_performance'
  | 'channel_performance'
  | 'roi_summary'
  | 'date_range_executive';

export interface ReportHistoryItem {
  id: number;
  title: string;
  report_type: ReportType;
  report_format: 'csv' | 'pdf';
  file_name: string;
  start_date: string | null;
  end_date: string | null;
  filters: Record<string, unknown>;
  summary_snapshot: Record<string, unknown>;
  row_count: number;
  generated_by_name: string | null;
  created_at: string;
}

export interface ReportPreviewResponse {
  title: string;
  report_type: ReportType;
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
  summary: CampaignMetricsSummary;
  row_count: number;
}
