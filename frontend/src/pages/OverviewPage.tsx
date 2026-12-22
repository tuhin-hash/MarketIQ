import { motion } from 'framer-motion';
import {
  ArrowRight,
  DollarSign,
  Eye,
  MousePointerClick,
  Percent,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, StatusBadge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { KpiCard } from '../components/ui/KpiCard';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatRoas,
  formatShortPeriod,
  presetToDateRange,
} from '../lib/format';
import type { DashboardSummary, DateRangePreset } from '../types';

export function OverviewPage() {
  const { currency, defaultDateRange } = useAuth();
  const [range, setRange] = useState<DateRangePreset>(defaultDateRange || 'all');
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = presetToDateRange(range);
      const res = await api.getDashboardSummary(params);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const pieData = data.channel_breakdown
    .filter((c) => c.revenue > 0)
    .map((c) => ({ name: c.name, value: c.revenue, color: c.brand_color }));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className="space-y-5">
      {/* Header row with date selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Executive Performance Snapshot
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {data.active_campaigns} active of {data.total_campaigns} campaigns • Budget utilisation{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {formatPercent(data.budget_utilization, 1)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 surface-card p-1">
          {([
            { id: '30d', label: '30D' },
            { id: '90d', label: '90D' },
            { id: '180d', label: '6M' },
            { id: 'all', label: 'All Time' },
          ] as Array<{ id: DateRangePreset; label: string }>).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setRange(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                range === opt.id
                  ? 'bg-gradient-to-r from-brand-electric to-brand-violet text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI Grid (all 9 required overview metrics) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <KpiCard
          label="Total Ad Spend"
          value={formatCurrency(data.total_spend.value, currency, { compact: true })}
          delta={data.total_spend.change_pct}
          invertDeltaColor
          icon={Wallet}
          accent="blue"
          formulaHint="Sum of daily advertising spend across filtered campaigns"
          delay={0.02}
        />
        <KpiCard
          label="Total Revenue"
          value={formatCurrency(data.total_revenue.value, currency, { compact: true })}
          delta={data.total_revenue.change_pct}
          icon={DollarSign}
          accent="emerald"
          formulaHint="Total attributed revenue from PostgreSQL campaign metrics"
          delay={0.05}
        />
        <KpiCard
          label="Blended ROAS"
          value={formatRoas(data.roas.value)}
          delta={data.roas.change_pct}
          icon={TrendingUp}
          accent="violet"
          formulaHint="ROAS = Revenue / Advertising Spend"
          delay={0.08}
        />
        <KpiCard
          label="Conversions"
          value={formatNumber(data.conversions.value, { compact: true })}
          delta={data.conversions.change_pct}
          icon={Target}
          accent="cyan"
          formulaHint="Total attributed conversions across active & historical campaigns"
          delay={0.11}
        />
        <KpiCard
          label="Conversion Rate"
          value={formatPercent(data.conversion_rate.value)}
          delta={data.conversion_rate.change_pct}
          icon={Zap}
          accent="amber"
          formulaHint="CVR = (Conversions / Clicks) × 100"
          delay={0.14}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Impressions"
          value={formatNumber(data.impressions.value, { compact: true })}
          delta={data.impressions.change_pct}
          icon={Eye}
          accent="blue"
          formulaHint="Total ad impressions served"
          delay={0.16}
        />
        <KpiCard
          label="Clicks"
          value={formatNumber(data.clicks.value, { compact: true })}
          delta={data.clicks.change_pct}
          icon={MousePointerClick}
          accent="violet"
          formulaHint="Total clicks across campaigns"
          delay={0.19}
        />
        <KpiCard
          label="Average CTR"
          value={formatPercent(data.avg_ctr.value)}
          delta={data.avg_ctr.change_pct}
          icon={Percent}
          accent="emerald"
          formulaHint="CTR = (Clicks / Impressions) × 100"
          delay={0.22}
        />
        <KpiCard
          label="Average CPC"
          value={formatCurrency(data.avg_cpc.value, currency)}
          delta={data.avg_cpc.change_pct}
          invertDeltaColor
          icon={DollarSign}
          accent="amber"
          formulaHint="CPC = Advertising Spend / Clicks"
          delay={0.25}
        />
      </div>

      {/* Main Trends + Channel Share */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Campaign Performance Trends"
            subtitle="Attributed revenue vs. advertising spend across selected period"
            action={
              <Link to="/analytics" className="inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline">
                Deep dive <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="h-[310px] w-full px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trends} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="ovRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="ovSpendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis
                  dataKey="period"
                  tickFormatter={formatShortPeriod}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={18}
                />
                <YAxis
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, { compact: true })}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v, name) =>
                        name === 'ROAS' ? formatRoas(v) : formatCurrency(v, currency)
                      }
                    />
                  }
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#8B5CF6" strokeWidth={2.4} fill="url(#ovRevGrad)" />
                <Area type="monotone" dataKey="spend" name="Ad Spend" stroke="#3B82F6" strokeWidth={2.2} fill="url(#ovSpendGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader
            title="Revenue Mix by Channel"
            subtitle="Share of attributed revenue"
            action={
              <Link to="/channels" className="text-xs font-medium text-brand-blue hover:underline">
                View all
              </Link>
            }
          />
          <div className="flex flex-1 flex-col justify-between px-4 pb-5">
            <div className="h-[185px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => formatCurrency(v, currency)} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {data.channel_breakdown.map((ch) => (
                <div key={ch.id} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ch.brand_color }} />
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">{ch.name}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">{ch.revenue_share.toFixed(1)}%</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{formatRoas(ch.roas)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Bottom: Channel ROAS bar + Key Insights + Top Campaigns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader title="Channel ROAS Comparison" subtitle="Return on ad spend across platforms" />
          <div className="h-[250px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.channel_breakdown} layout="vertical" margin={{ left: 8, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}x`} />
                <YAxis type="category" dataKey="name" width={105} tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatRoas(v)} />} />
                <Bar dataKey="roas" name="ROAS" radius={[0, 8, 8, 0]} barSize={20}>
                  {data.channel_breakdown.map((ch) => (
                    <Cell key={ch.id} fill={ch.brand_color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title="Key AI Business Insights"
            subtitle="Evidence-backed recommendations generated from live metrics"
            action={
              <Link to="/insights" className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline">
                <Sparkles className="h-3.5 w-3.5" /> Open AI Hub
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-3 px-5 pb-5 sm:grid-cols-2">
            {data.key_insights.map((ins) => (
              <div
                key={ins.id}
                className="surface-elevated flex flex-col justify-between rounded-xl p-3.5 transition hover:border-brand-blue/35"
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <StatusBadge status={ins.severity} />
                    <Badge tone="neutral">{ins.source === 'ollama' ? 'Ollama' : 'Analytics AI'}</Badge>
                  </div>
                  <p className="line-clamp-1 text-xs font-semibold text-slate-900 dark:text-white">{ins.title}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {ins.summary}
                  </p>
                </div>
                {ins.expected_impact && (
                  <p className="mt-2.5 text-[11px] font-medium text-brand-blue dark:text-blue-400">{ins.expected_impact}</p>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Top Campaigns Table */}
      <Card>
        <CardHeader
          title="Top Performing Campaigns"
          subtitle="Ranked by attributed revenue in the selected window"
          action={
            <Link to="/campaigns" className="inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline">
              Manage campaigns <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="overflow-x-auto pb-2">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Campaign</th>
                <th className="px-4 py-3 font-semibold">Channel</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Spend</th>
                <th className="px-4 py-3 text-right font-semibold">Revenue</th>
                <th className="px-4 py-3 text-right font-semibold">CTR</th>
                <th className="px-4 py-3 text-right font-semibold">Conv.</th>
                <th className="px-5 py-3 text-right font-semibold">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
              {data.recent_campaigns.map((c) => (
                <tr key={c.id} className="transition hover:bg-slate-50/80 dark:hover:bg-white/[0.02]">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{c.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{c.code}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.channel_color }} />
                      {c.channel_name}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(c.metrics.spend, currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(c.metrics.revenue, currency)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                    {formatPercent(c.metrics.ctr)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                    {formatNumber(c.metrics.conversions)}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatRoas(c.metrics.roas)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </motion.div>
  );
}
