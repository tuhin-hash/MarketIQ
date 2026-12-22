import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { InsightsPage } from '../pages/InsightsPage';

vi.mock('../lib/api', () => ({
  getStoredToken: () => null,
  setStoredToken: vi.fn(),
  api: {
    me: vi.fn(),
    getInsights: vi.fn().mockResolvedValue({
      engine: {
        ollama_enabled: true,
        ollama_reachable: false,
        configured_model: 'llama3.2',
        active_mode: 'analytics_fallback',
        status_message: 'Deterministic fallback active.',
      },
      summary_counts: { total: 1, open: 1, applied: 0, critical: 1, opportunities: 0, positive: 0 },
      insights: [
        {
          id: 1,
          title: 'Underperforming ROAS on Display Conquest',
          category: 'underperformance',
          severity: 'critical',
          status: 'open',
          source: 'analytics_fallback',
          model_name: null,
          campaign_id: 5,
          campaign_name: 'Display Conquest',
          channel_id: 1,
          channel_name: 'Google Ads',
          summary: 'Delivered 1.12x ROAS on $18,000 spend.',
          recommendation: 'Pause low-converting placements immediately.',
          expected_impact: 'Protects $3,600 in ad spend',
          estimated_budget_delta: -3600,
          confidence: 0.89,
          evidence: {},
          created_at: '2026-12-22T00:00:00Z',
        },
      ],
      budget_reallocation: [],
      disclaimer: 'Synthetic demo records only.',
    }),
  },
}));

describe('InsightsPage', () => {
  it('displays fallback engine status and actionable insight cards', async () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter>
              <InsightsPage />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Deterministic Analytics Fallback Active')).toBeInTheDocument();
    });
    expect(screen.getByText('Underperforming ROAS on Display Conquest')).toBeInTheDocument();
    expect(screen.getByText('Mark Applied')).toBeInTheDocument();
  });
});
