import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { CampaignsPage } from '../pages/CampaignsPage';

vi.mock('../lib/api', () => ({
  getStoredToken: () => null,
  setStoredToken: vi.fn(),
  api: {
    me: vi.fn(),
    getChannels: vi.fn().mockResolvedValue({
      channels: [{ id: 1, slug: 'google-ads', name: 'Google Ads', brand_color: '#3B82F6', category: 'paid', is_paid: true, description: '', data_source_note: '', campaigns_count: 1, active_campaigns: 1, budget: 36000, spend: 1000, revenue: 4000, profit: 3000, impressions: 10000, clicks: 300, conversions: 20, ctr: 3, cpc: 3.3, cpa: 50, cpm: 100, conversion_rate: 6.67, roas: 4, roi: 300, budget_utilization: 2.7, spend_share: 100, revenue_share: 100 }],
      trend_revenue: [],
      trend_spend: [],
      data_disclaimer: '',
    }),
    getCampaigns: vi.fn().mockResolvedValue({
      items: [
        { id: 10, code: 'CMP-GOO-101', name: 'High-Intent Brand Terms', channel_id: 1, channel_name: 'Google Ads', channel_slug: 'google-ads', channel_color: '#3B82F6', status: 'active', objective: 'Conversions', target_audience: 'Brand', region: 'North America', budget: 36000, target_roas: 4.5, start_date: '2026-06-01', end_date: '2027-01-20', notes: '', created_at: '2026-06-01T00:00:00Z', updated_at: '2026-12-22T00:00:00Z', performance_tier: 'top', metrics: { impressions: 100000, reach: 75000, clicks: 5000, conversions: 350, spend: 12000, revenue: 60000, profit: 48000, ctr: 5.0, cpc: 2.4, cpa: 34.3, cpm: 120, conversion_rate: 7.0, roas: 5.0, roi: 400, aov: 171.4, budget_utilization: 33.3 } },
      ],
      total: 1,
      page: 1,
      page_size: 12,
      total_pages: 1,
    }),
  },
}));

describe('CampaignsPage', () => {
  it('renders campaign table with actions and filter bar', async () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter>
              <CampaignsPage />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('High-Intent Brand Terms')).toBeInTheDocument();
    });
    expect(screen.getByText('New Campaign')).toBeInTheDocument();
    expect(screen.getByText('5.00x')).toBeInTheDocument();
  });
});
