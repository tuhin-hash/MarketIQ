import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { OverviewPage } from '../pages/OverviewPage';

vi.mock('../lib/api', () => ({
  getStoredToken: () => null,
  setStoredToken: vi.fn(),
  api: {
    me: vi.fn(),
    getDashboardSummary: vi.fn().mockResolvedValue({
      start_date: '2026-06-01',
      end_date: '2026-12-22',
      total_campaigns: 24,
      active_campaigns: 18,
      total_budget: 600000,
      total_spend: { value: 320000, previous_value: 290000, change_pct: 10.3 },
      total_revenue: { value: 1280000, previous_value: 1100000, change_pct: 16.4 },
      impressions: { value: 18500000, previous_value: 17000000, change_pct: 8.8 },
      clicks: { value: 495000, previous_value: 440000, change_pct: 12.5 },
      conversions: { value: 14200, previous_value: 12500, change_pct: 13.6 },
      avg_ctr: { value: 2.68, previous_value: 2.59, change_pct: 3.5 },
      avg_cpc: { value: 0.65, previous_value: 0.66, change_pct: -1.5 },
      avg_cpa: { value: 22.54, previous_value: 23.2, change_pct: -2.8 },
      conversion_rate: { value: 2.87, previous_value: 2.84, change_pct: 1.1 },
      roas: { value: 4.0, previous_value: 3.79, change_pct: 5.5 },
      roi: { value: 300.0, previous_value: 279.0, change_pct: 7.5 },
      budget_utilization: 53.3,
      trends: [{ period: '2026-11', spend: 120000, revenue: 490000, impressions: 6000000, reach: 4500000, clicks: 150000, conversions: 4200, profit: 370000, ctr: 2.5, cpc: 0.8, cpa: 28.5, cpm: 20, conversion_rate: 2.8, roas: 4.08, roi: 308, aov: 116, budget_utilization: 50 }],
      channel_breakdown: [
        { id: 1, slug: 'google-ads', name: 'Google Ads', category: 'paid', description: 'Search', brand_color: '#3B82F6', is_paid: true, data_source_note: 'Demo', campaigns_count: 6, active_campaigns: 5, budget: 200000, spend: 150000, revenue: 600000, profit: 450000, impressions: 7000000, clicks: 200000, conversions: 5200, ctr: 2.86, cpc: 0.75, cpa: 28.8, cpm: 21.4, conversion_rate: 2.6, roas: 4.0, roi: 300, budget_utilization: 75, spend_share: 46.9, revenue_share: 46.9 },
      ],
      recent_campaigns: [
        { id: 1, code: 'CMP-GOO-101', name: 'Search Brand Terms', channel_id: 1, channel_name: 'Google Ads', channel_slug: 'google-ads', channel_color: '#3B82F6', status: 'active', objective: 'Conversions', target_audience: 'Branded', region: 'North America', budget: 36000, target_roas: 4.5, start_date: '2026-06-01', end_date: '2027-01-20', notes: '', created_at: '2026-06-01T00:00:00Z', updated_at: '2026-12-22T00:00:00Z', performance_tier: 'top', metrics: { impressions: 1000000, reach: 780000, clicks: 68000, conversions: 6400, spend: 30000, revenue: 185000, profit: 155000, ctr: 6.8, cpc: 0.44, cpa: 4.69, cpm: 30, conversion_rate: 9.41, roas: 6.17, roi: 516.7, aov: 28.9, budget_utilization: 83.3 } },
      ],
      key_insights: [
        { id: 1, title: 'Scale Search Brand Terms', category: 'high_performer', severity: 'positive', source: 'analytics_fallback', summary: 'Strong 6.17x ROAS.', expected_impact: '+$25k upside', campaign_name: 'Search Brand Terms', channel_name: 'Google Ads' },
      ],
      data_disclaimer: 'Synthetic demo dataset',
    }),
  },
}));

describe('OverviewPage', () => {
  it('renders KPI cards, channel summary, and AI insight preview', async () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter>
              <OverviewPage />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Executive Performance Snapshot')).toBeInTheDocument();
    });
    expect(api.getDashboardSummary).toHaveBeenCalled();
    expect(screen.getByText('Total Ad Spend')).toBeInTheDocument();
    expect(screen.getByText('Blended ROAS')).toBeInTheDocument();
    expect(screen.getAllByText('4.00x').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Search Brand Terms')).toBeInTheDocument();
    expect(screen.getByText('Scale Search Brand Terms')).toBeInTheDocument();
  });
});
