import { render, screen } from '@testing-library/react';
import { TrendingUp } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { KpiCard } from '../components/ui/KpiCard';

describe('KpiCard', () => {
  it('renders label, formatted value, and positive delta badge', () => {
    render(<KpiCard label="Blended ROAS" value="4.25x" delta={12.4} icon={TrendingUp} accent="violet" />);
    expect(screen.getByText('Blended ROAS')).toBeInTheDocument();
    expect(screen.getByText('4.25x')).toBeInTheDocument();
    expect(screen.getByText('12.4%')).toBeInTheDocument();
  });

  it('shows fallback sublabel when delta is null', () => {
    render(<KpiCard label="CTR" value="2.80%" delta={null} sublabel="Clicks / Imp." icon={TrendingUp} />);
    expect(screen.getByText('Clicks / Imp.')).toBeInTheDocument();
  });
});
