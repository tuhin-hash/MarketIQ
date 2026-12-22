import type { CurrencyCode, DateRangePreset } from '../types';

const CURRENCY_CONFIG: Record<CurrencyCode, { locale: string; symbol: string; rate: number }> = {
  USD: { locale: 'en-US', symbol: '$', rate: 1 },
  INR: { locale: 'en-IN', symbol: '₹', rate: 84 },
  EUR: { locale: 'de-DE', symbol: '€', rate: 0.92 },
  GBP: { locale: 'en-GB', symbol: '£', rate: 0.79 },
};

export function convertCurrency(value: number, currency: CurrencyCode = 'USD'): number {
  return value * (CURRENCY_CONFIG[currency]?.rate ?? 1);
}

export function formatCurrency(
  value: number | null | undefined,
  currency: CurrencyCode = 'USD',
  options?: { compact?: boolean; decimals?: number }
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const converted = convertCurrency(value, currency);
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.USD;
  if (options?.compact && Math.abs(converted) >= 1000) {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: Math.abs(converted) >= 1_000_000 ? 2 : 1,
    }).format(converted);
  }
  const decimals = options?.decimals ?? (Math.abs(converted) >= 1000 ? 0 : 2);
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(converted);
}

export function formatNumber(
  value: number | null | undefined,
  options?: { compact?: boolean; decimals?: number }
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (options?.compact && Math.abs(value) >= 1000) {
    return new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: Math.abs(value) >= 1_000_000 ? 2 : 1,
    }).format(value);
  }
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: options?.decimals ?? 0,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value.toFixed(decimals)}%`;
}

export function formatRoas(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value.toFixed(2)}x`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortPeriod(period: string): string {
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [y, m] = period.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(period)) {
    const d = new Date(`${period}T00:00:00`);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return period;
}

export function presetToDateRange(preset: DateRangePreset): { start_date?: string; end_date?: string } {
  if (preset === 'all') return {};
  const days = preset === '30d' ? 30 : preset === '90d' ? 90 : 180;
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days);
  return {
    start_date: start.toISOString().slice(0, 10),
    end_date: end.toISOString().slice(0, 10),
  };
}
