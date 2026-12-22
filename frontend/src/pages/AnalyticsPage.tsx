import { motion } from 'framer-motion';
import { AlertTriangle, Calculator, DollarSign, Percent, TrendingUp, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { KpiCard } from '../components/ui/KpiCard';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
  formatRoas,
  formatShortPeriod,
} from '../lib/format';
import type { AnalyticsOverview } from '../types';

export function AnalyticsPage() {
  const { currency } = useAuth();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [channelId, setChannelId] = useState('');
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAnalyticsOverview({
        granularity,
        channel_id: channelId ? Number(channelId) : undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [granularity, channelId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const k = data.kpis;
  const maxFunnel = Math.max(1, data.funnel[0]?.count || 1);
  const topCampaignChart = data.campaign_comparison.slice(0, 8).map((c) => ({
    name: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
    Spend: c.metrics.spend,
    Revenue: c.metrics.revenue,
    ROAS: c.metrics.roas ?? 0,
  }));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Marketing Analytics</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exact KPI calculations, trend decompositions, conversion funnel, budget pacing &amp; anomaly detection
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter analytics by channel"
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-white/12 surface-card px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
          >
            <option value="">All Channels</option>
            {data.channel_comparison.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 surface-card p-1">
            {(['daily', 'weekly', 'monthly'] as const).map((g) => (
              <button
                key={g}
                onClick={() => setGranularity(g)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  granularity === g
                    ? 'bg-gradient-to-r from-brand-electric to-brand-violet text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Exact KPI formulas strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="CTR" value={formatPercent(k.ctr)} icon={Percent} accent="blue" formulaHint="(Clicks / Impressions) × 100" sublabel="Clicks / Imp." />
        <KpiCard label="CPC" value={formatCurrency(k.cpc, currency)} icon={DollarSign} accent="cyan" formulaHint="Spend / Clicks" sublabel="Spend / Clicks" />
        <KpiCard label="CPA" value={formatCurrency(k.cpa, currency)} icon={DollarSign} accent="amber" formulaHint="Spend / Conversions" sublabel="Spend / Conv." />
        <KpiCard label="CVR" value={formatPercent(k.conversion_rate)} icon={Zap} accent="violet" formulaHint="(Conversions / Clicks) × 100" sublabel="Conv. / Clicks" />
        <KpiCard label="ROAS" value={formatRoas(k.roas)} icon={TrendingUp} accent="emerald" formulaHint="Revenue / Spend" sublabel="Revenue / Spend" />
        <KpiCard label="ROI" value={formatPercent(k.roi, 1)} icon={Calculator} accent="emerald" formulaHint="((Revenue - Spend) / Spend) × 100" sublabel="(Rev-Spend)/Spend" />
      </div>

      {/* Revenue vs Spend & ROAS Trend */}
      <Card>
        <CardHeader
          title={`Revenue, Spend & ROAS (${granularity})`}
          subtitle="Dual-axis performance trend calculated directly from daily_campaign_metrics"
        />
        <div className="h-[320px] px-3 pb-4">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={granularity === 'daily' ? data.trends.slice(-60) : data.trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
              <XAxis
                dataKey="period"
                tickFormatter={formatShortPeriod}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={16}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCurrency(v, currency, { compact: true })}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}x`}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    valueFormatter={(v, name) => (name === 'ROAS' ? formatRoas(v) : formatCurrency(v, currency))}
                  />
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="left" dataKey="spend" name="Spend" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#8B5CF6" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Line yAxisId="right" type="monotone" dataKey="roas" name="ROAS" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Conversion Funnel + CTR/CVR Trend */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader title="Conversion Funnel" subtitle="Drop-off progression from impression to conversion" />
          <div className="space-y-4 px-5 pb-5">
            {data.funnel.map((stage, idx) => {
              const pctWidth = Math.max(8, (Math.log10(stage.count + 1) / Math.log10(maxFunnel + 1)) * 100);
              const barColors = [
                'from-blue-600 to-blue-400',
                'from-indigo-600 to-blue-500',
                'from-violet-600 to-purple-500',
                'from-emerald-600 to-teal-400',
              ];
              return (
                <div key={stage.stage} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{stage.stage}</span>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-white">{formatNumber(stage.count)}</span>
                      {idx > 0 && (
                        <Badge tone="blue">{formatPercent(stage.conversion_from_previous, 2)} step CVR</Badge>
                      )}
                    </div>
                  </div>
                  <div className="h-7 w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-white/5">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pctWidth}%` }}
                      transition={{ duration: 0.5, delay: idx * 0.08 }}
                      className={`flex h-full items-center justify-end rounded-xl bg-gradient-to-r px-2.5 text-[10px] font-bold text-white ${
                        barColors[idx % barColors.length]
                      }`}
                    >
                      {stage.share_of_top !== null ? `${stage.share_of_top.toFixed(2)}%` : ''}
                    </motion.div>
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] text-slate-400">
              Note: Bar widths use logarithmic scaling for readability across multi-million impression funnels.
              &quot;Engaged Sessions&quot; is estimated at 62% of clicks.
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader title="CTR & Conversion Rate Dynamics" subtitle="Efficiency trends over time" />
          <div className="h-[275px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={granularity === 'daily' ? data.trends.slice(-60) : data.trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis
                  dataKey="period"
                  tickFormatter={formatShortPeriod}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatPercent(v)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="ctr" name="CTR (%)" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="conversion_rate" name="CVR (%)" stroke="#10B981" fill="#10B981" fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Campaign comparison & Budget utilization */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Campaign Comparison (Top 8 by Revenue)" subtitle="Spend vs. attributed revenue" />
          <div className="h-[290px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCampaignChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--chart-axis)', fontSize: 10 }} angle={-14} textAnchor="end" height={52} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v, currency, { compact: true })} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatCurrency(v, currency)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Spend" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Revenue" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Budget Utilisation Pacing" subtitle="Spend as % of allocated budget" />
          <div className="max-h-[290px] space-y-3 overflow-y-auto px-5 pb-5">
            {data.budget_utilization.slice(0, 10).map((b) => {
              const over = b.utilization_pct >= 95;
              return (
                <div key={b.campaign_id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{b.campaign_name}</span>
                    <span className={`shrink-0 font-semibold tabular-nums ${over ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'}`}>
                      {b.utilization_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full ${over ? 'bg-rose-500' : 'bg-gradient-to-r from-brand-electric to-brand-violet'}`}
                      style={{ width: `${Math.min(100, b.utilization_pct)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                    <span>{formatCurrency(b.spend, currency, { compact: true })} spent</span>
                    <span>of {formatCurrency(b.budget, currency, { compact: true })}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Anomaly Detection + Formula Reference */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Detected Statistical Anomalies (z-score ≥ 2.4)"
            subtitle="Recent 21-day deviations from each campaign's historical baseline"
          />
          <div className="overflow-x-auto pb-2">
            {data.anomalies.length === 0 ? (
              <p className="px-5 pb-5 text-xs text-slate-500">No significant anomalies detected.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Date</th>
                    <th className="px-3 py-2.5 font-semibold">Campaign</th>
                    <th className="px-3 py-2.5 font-semibold">Metric</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Observed vs Mean</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Z-Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                  {data.anomalies.slice(0, 7).map((a, i) => (
                    <tr key={`${a.campaign_id}-${a.metric}-${i}`}>
                      <td className="px-5 py-2.5 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {formatDate(a.metric_date)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-white">{a.campaign_name}</div>
                        <div className="text-[10px] text-slate-400">{a.channel_name}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={a.direction === 'spike' ? 'amber' : 'rose'}>
                          <AlertTriangle className="h-3 w-3" /> {a.metric} {a.direction}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-200">
                        {a.value} <span className="text-slate-400">vs {a.baseline_mean}</span>
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-semibold text-amber-600 dark:text-amber-400">
                        {a.z_score > 0 ? `+${a.z_score}` : a.z_score}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="KPI Methodology Reference" subtitle="Standardised formulas with zero-division protection" />
          <div className="space-y-2 px-5 pb-5">
            {data.formula_reference.map((f) => (
              <div key={f.metric} className="surface-elevated flex items-center justify-between gap-3 rounded-xl px-3 py-2">
                <div>
                  <span className="text-xs font-bold text-brand-blue">{f.metric}</span>
                  <span className="ml-2 text-xs text-slate-600 dark:text-slate-300">{f.name}</span>
                </div>
                <code className="rounded-md bg-slate-200/70 dark:bg-navy-900 px-2 py-0.5 text-[10px] font-medium text-slate-800 dark:text-slate-200">
                  {f.formula}
                </code>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </motion.div>
  );
}
