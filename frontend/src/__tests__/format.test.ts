import { describe, expect, it } from 'vitest';
import { formatCurrency, formatNumber, formatPercent, formatRoas } from '../lib/format';

describe('format helpers', () => {
  it('formats USD currency and compact notation', () => {
    expect(formatCurrency(1250, 'USD')).toBe('$1,250');
    expect(formatCurrency(24500, 'USD', { compact: true })).toMatch(/\$24\.5K/i);
    expect(formatCurrency(null, 'USD')).toBe('—');
  });

  it('formats percentages, numbers, and ROAS safely', () => {
    expect(formatPercent(3.456)).toBe('3.46%');
    expect(formatPercent(null)).toBe('—');
    expect(formatRoas(4.2)).toBe('4.20x');
    expect(formatRoas(undefined)).toBe('—');
    expect(formatNumber(123456)).toBe('123,456');
  });
});
