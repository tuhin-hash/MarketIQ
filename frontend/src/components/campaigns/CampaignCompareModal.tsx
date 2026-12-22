import { Trophy } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatNumber, formatPercent, formatRoas } from '../../lib/format';
import type { CampaignCompareResponse } from '../../types';
import { ChartTooltip } from '../ui/ChartTooltip';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/Badge';

export function CampaignCompareModal({
  open,
  onClose,
  data,
}: {
  open: boolean;
  onClose: () => void;
  data: CampaignCompareResponse | null;
}) {
  const { currency } = useAuth();
  if (!data) return null;

  const chartData = data.campaigns.map((c) => ({
    name: c.name.length > 20 ? `${c.name.slice(0, 18)}…` : c.name,
    Spend: c.metrics.spend,
    Revenue: c.metrics.revenue,
    ROAS: c.metrics.roas ?? 0,
  }));

  const rows: Array<{
    label: string;
    render: (c: CampaignCompareResponse['campaigns'][number]) => string;
    winnerId?: number | null;
  }> = [
    { label: 'Channel', render: (c) => c.channel_name },
    { label: 'Budget', render: (c) => formatCurrency(c.budget, currency) },
    { label: 'Spend', render: (c) => formatCurrency(c.metrics.spend, currency) },
    { label: 'Revenue', render: (c) => formatCurrency(c.metrics.revenue, currency), winnerId: data.winner_revenue_id },
    { label: 'Impressions', render: (c) => formatNumber(c.metrics.impressions, { compact: true }) },
    { label: 'Clicks', render: (c) => formatNumber(c.metrics.clicks, { compact: true }) },
    { label: 'Conversions', render: (c) => formatNumber(c.metrics.conversions) },
    { label: 'CTR', render: (c) => formatPercent(c.metrics.ctr), winnerId: data.winner_ctr_id },
    { label: 'CPC', render: (c) => formatCurrency(c.metrics.cpc, currency) },
    { label: 'CPA', render: (c) => formatCurrency(c.metrics.cpa, currency), winnerId: data.lowest_cpa_id },
    { label: 'Conversion Rate', render: (c) => formatPercent(c.metrics.conversion_rate) },
    { label: 'ROAS', render: (c) => formatRoas(c.metrics.roas), winnerId: data.winner_roas_id },
    { label: 'ROI', render: (c) => formatPercent(c.metrics.roi, 1) },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Campaign Performance Comparison"
      subtitle={`Comparing ${data.campaigns.length} selected campaigns side by side`}
      maxWidth="max-w-5xl"
    >
      <div className="space-y-5">
        <div className="h-64 w-full rounded-xl border border-slate-200 dark:border-white/10 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => formatCurrency(v, currency)} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Spend" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Revenue" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-navy-850 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Metric</th>
                {data.campaigns.map((c) => (
                  <th key={c.id} className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    <div className="flex flex-col gap-1">
                      <span className="truncate max-w-[180px]">{c.name}</span>
                      <StatusBadge status={c.status} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
              {rows.map((r) => (
                <tr key={r.label} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400">{r.label}</td>
                  {data.campaigns.map((c) => {
                    const isWinner = r.winnerId === c.id;
                    return (
                      <td
                        key={c.id}
                        className={`px-4 py-2.5 tabular-nums font-medium ${
                          isWinner ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {r.render(c)}
                          {isWinner && <Trophy className="h-3.5 w-3.5 text-emerald-500" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
