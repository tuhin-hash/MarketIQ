import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatNumber, formatPercent, formatRoas, formatShortPeriod } from '../lib/format';
import type { ChannelsOverview } from '../types';

export function ChannelsPage() {
  const { currency } = useAuth();
  const [data, setData] = useState<ChannelsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getChannels();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load channel performance.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const trendRevRows = data.trend_revenue.map((pt) => ({
    period: formatShortPeriod(pt.period),
    ...pt.values,
  }));

  const shareData = data.channels.map((c) => ({
    name: c.name,
    'Spend Share %': c.spend_share,
    'Revenue Share %': c.revenue_share,
  }));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Channel Performance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cross-platform performance across Google Ads, Meta Ads, LinkedIn Ads, Organic Search &amp; Email Marketing
          </p>
        </div>
        <Badge tone="amber">
          <Info className="h-3 w-3" /> Simulated platform data — no live API keys connected
        </Badge>
      </div>

      {/* 5 Platform Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {data.channels.map((ch, idx) => (
          <motion.div
            key={ch.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
          >
            <Card hover className="h-full p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: ch.brand_color }} />
                  <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">{ch.name}</h3>
                </div>
                <Badge tone={ch.is_paid ? 'blue' : 'emerald'}>{ch.category}</Badge>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {ch.description}
              </p>

              <div className="mt-4 space-y-2 border-t border-slate-200/80 dark:border-white/10 pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Revenue</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(ch.revenue, currency, { compact: true })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Spend</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatCurrency(ch.spend, currency, { compact: true })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ROAS</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatRoas(ch.roas)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Conversions</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatNumber(ch.conversions)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Campaigns</span>
                  <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                    {ch.active_campaigns} active / {ch.campaigns_count}
                  </span>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Trend & Efficiency Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Monthly Revenue by Platform" subtitle="Trajectory of attributed revenue across all 5 channels" />
          <div className="h-[310px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendRevRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="period" tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v, currency, { compact: true })} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatCurrency(v, currency)} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {data.channels.map((ch) => (
                  <Line key={ch.id} type="monotone" dataKey={ch.name} stroke={ch.brand_color} strokeWidth={2.2} dot={{ r: 2.5 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Spend Share vs. Revenue Share" subtitle="Efficiency gap highlights under/over-allocated channels" />
          <div className="h-[310px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shareData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--chart-axis)', fontSize: 10 }} angle={-14} textAnchor="end" height={48} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v.toFixed(1)}%`} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Spend Share %" fill="#3B82F6" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Revenue Share %" fill="#8B5CF6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Detailed Channel Comparison Table */}
      <Card>
        <CardHeader title="Complete Channel Comparison Matrix" subtitle="Aggregated from daily_campaign_metrics in PostgreSQL" />
        <div className="overflow-x-auto pb-2">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Platform</th>
                <th className="px-3 py-3 text-right font-semibold">Spend</th>
                <th className="px-3 py-3 text-right font-semibold">Revenue</th>
                <th className="px-3 py-3 text-right font-semibold">Impressions</th>
                <th className="px-3 py-3 text-right font-semibold">Clicks</th>
                <th className="px-3 py-3 text-right font-semibold">Conversions</th>
                <th className="px-3 py-3 text-right font-semibold">CTR</th>
                <th className="px-3 py-3 text-right font-semibold">CPC</th>
                <th className="px-3 py-3 text-right font-semibold">CPA</th>
                <th className="px-3 py-3 text-right font-semibold">ROAS</th>
                <th className="px-5 py-3 text-right font-semibold">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
              {data.channels.map((ch) => (
                <tr key={ch.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ch.brand_color }} />
                      {ch.name}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(ch.spend, currency)}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{formatCurrency(ch.revenue, currency)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-500 dark:text-slate-400">{formatNumber(ch.impressions, { compact: true })}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-500 dark:text-slate-400">{formatNumber(ch.clicks, { compact: true })}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatNumber(ch.conversions)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatPercent(ch.ctr)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(ch.cpc, currency)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(ch.cpa, currency)}</td>
                  <td className="px-3 py-3 text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{formatRoas(ch.roas)}</td>
                  <td className="px-5 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatPercent(ch.roi, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </motion.div>
  );
}
