import type {
  AnalyticsOverview,
  CampaignCompareResponse,
  CampaignDetail,
  CampaignItem,
  ChannelsOverview,
  DashboardSummary,
  InsightItem,
  InsightsOverview,
  PaginatedResponse,
  ReportHistoryItem,
  ReportPreviewResponse,
  ReportType,
  SegmentationResponse,
  TokenResponse,
  UserPreferences,
  UserProfile,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || 'http://127.0.0.1:8000/api/v1';
const TOKEN_KEY = 'marketiq_access_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return '';
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    if (!path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      window.dispatchEvent(new CustomEvent('marketiq:unauthorized'));
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (typeof errBody?.detail === 'string') {
        message = errBody.detail;
      } else if (Array.isArray(errBody?.errors) && errBody.errors[0]?.msg) {
        message = errBody.errors[0].msg;
      }
    } catch {
      // keep fallback message
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

async function downloadBlob(path: string, init?: RequestInit, fallbackFilename = 'marketiq_export'): Promise<string> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });
  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) message = err.detail;
    } catch {
      // ignore
    }
    throw new ApiError(message, res.status);
  }

  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackFilename;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export const api = {
  health: () =>
    request<{
      status: string;
      app: string;
      version: string;
      environment: string;
      database: { status: string; dialect: string; version?: string };
      ai_engine: { active_mode: string; configured_model: string; ollama_reachable: boolean; status_message: string };
    }>('/health'),

  login: (email: string, password: string) =>
    request<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { full_name: string; email: string; password: string; job_title?: string; company?: string }) =>
    request<TokenResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<UserProfile>('/auth/me'),

  getDashboardSummary: (params?: { start_date?: string; end_date?: string; channel_id?: number }) =>
    request<DashboardSummary>(`/dashboard/summary${buildQuery(params)}`),

  getAnalyticsOverview: (params?: {
    start_date?: string;
    end_date?: string;
    channel_id?: number;
    granularity?: 'daily' | 'weekly' | 'monthly';
  }) => request<AnalyticsOverview>(`/analytics/overview${buildQuery(params)}`),

  getChannels: (params?: { start_date?: string; end_date?: string }) =>
    request<ChannelsOverview>(`/channels${buildQuery(params)}`),

  getCampaigns: (params?: {
    search?: string;
    channel_id?: number;
    status?: string;
    start_date?: string;
    end_date?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    page?: number;
    page_size?: number;
  }) => request<PaginatedResponse<CampaignItem>>(`/campaigns${buildQuery(params)}`),

  getCampaign: (id: number) => request<CampaignDetail>(`/campaigns/${id}`),

  createCampaign: (payload: Record<string, unknown>) =>
    request<CampaignDetail>('/campaigns', { method: 'POST', body: JSON.stringify(payload) }),

  updateCampaign: (id: number, payload: Record<string, unknown>) =>
    request<CampaignDetail>(`/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  deleteCampaign: (id: number) => request<{ message: string }>(`/campaigns/${id}`, { method: 'DELETE' }),

  compareCampaigns: (campaign_ids: number[]) =>
    request<CampaignCompareResponse>('/campaigns/compare', {
      method: 'POST',
      body: JSON.stringify({ campaign_ids }),
    }),

  getSegmentation: (n_clusters = 4) =>
    request<SegmentationResponse>(`/segmentation${buildQuery({ n_clusters })}`),

  getInsights: (params?: { category?: string; severity?: string; status?: string }) =>
    request<InsightsOverview>(`/insights${buildQuery(params)}`),

  generateInsights: (payload?: { use_ollama?: boolean; start_date?: string; end_date?: string }) =>
    request<InsightsOverview>('/insights/generate', {
      method: 'POST',
      body: JSON.stringify(payload ?? { use_ollama: true }),
    }),

  updateInsightStatus: (id: number, status: 'open' | 'applied' | 'dismissed') =>
    request<InsightItem>(`/insights/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  previewReport: (params: {
    report_type: ReportType;
    start_date?: string;
    end_date?: string;
    channel_id?: number;
    status?: string;
  }) => request<ReportPreviewResponse>(`/reports/preview${buildQuery(params)}`),

  exportReport: (payload: {
    title?: string;
    report_type: ReportType;
    report_format: 'csv' | 'pdf';
    start_date?: string;
    end_date?: string;
    channel_id?: number;
    status?: string;
  }) =>
    downloadBlob(
      '/reports/export',
      { method: 'POST', body: JSON.stringify(payload) },
      `marketiq_${payload.report_type}.${payload.report_format}`
    ),

  getReportHistory: () => request<ReportHistoryItem[]>('/reports/history'),

  downloadReportFromHistory: (id: number, fallbackName: string) =>
    downloadBlob(`/reports/history/${id}/download`, { method: 'GET' }, fallbackName),

  deleteReportHistory: (id: number) =>
    request<{ message: string }>(`/reports/history/${id}`, { method: 'DELETE' }),

  updateProfile: (payload: { full_name: string; job_title: string; company: string }) =>
    request<UserProfile>('/settings/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  updatePreferences: (payload: UserPreferences) =>
    request<UserProfile>('/settings/preferences', { method: 'PUT', body: JSON.stringify(payload) }),

  changePassword: (payload: { current_password: string; new_password: string }) =>
    request<{ message: string }>('/settings/password', { method: 'PUT', body: JSON.stringify(payload) }),

  getAppInfo: () =>
    request<{
      app_name: string;
      version: string;
      environment: string;
      database: { status: string; dialect: string; version?: string };
      ai_engine: {
        ollama_enabled: boolean;
        ollama_reachable: boolean;
        configured_model: string;
        active_mode: string;
        status_message: string;
      };
      dataset_notice: string;
    }>('/settings/app-info'),
};
