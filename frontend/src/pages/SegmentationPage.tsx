import { motion } from 'framer-motion';
import { Award, Layers, ShoppingBag, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { KpiCard } from '../components/ui/KpiCard';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatNumber } from '../lib/format';
import type { SegmentationResponse } from '../types';

export function SegmentationPage() {
  const { currency } = useAuth();
  const [k, setK] = useState(4);
  const [data, setData] = useState<SegmentationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSegmentation(k);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run customer segmentation.');
    } finally {
      setLoading(false);
    }
  }, [k]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const colorByLabel = Object.fromEntries(data.segments.map((s) => [s.label, s.color]));
  const avgOrderVal = data.total_transactions > 0 ? data.total_customer_revenue / data.total_transactions : 0;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      {/* Header + K selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Customer Segmentation</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            RFM analysis + Scikit-learn K-Means clustering across {formatNumber(data.customers_with_orders)} active customers
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone="violet">Silhouette Score: {data.silhouette_score.toFixed(3)}</Badge>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 surface-card p-1">
            <span className="px-2 text-[11px] font-medium text-slate-500">Clusters (k):</span>
            {[3, 4, 5, 6].map((val) => (
              <button
                key={val}
                onClick={() => setK(val)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  k === val
                    ? 'bg-gradient-to-r from-brand-electric to-brand-violet text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Customers" value={formatNumber(data.total_customers)} icon={Users} accent="blue" sublabel={`${data.customers_with_orders} with completed orders`} />
        <KpiCard label="Completed Orders" value={formatNumber(data.total_transactions)} icon={ShoppingBag} accent="violet" sublabel={`Reference date: ${data.reference_date}`} />
        <KpiCard label="Total Customer Revenue" value={formatCurrency(data.total_customer_revenue, currency, { compact: true })} icon={Award} accent="emerald" sublabel={`Avg order: ${formatCurrency(avgOrderVal, currency)}`} />
        <KpiCard label="Optimal K Suggested" value={`k = ${data.optimal_k_recommended}`} icon={Layers} accent="amber" sublabel={`Active k=${data.n_clusters} • sil ${data.silhouette_score.toFixed(3)}`} />
      </div>

      {/* Cluster Scatter (PCA 2D) + Segment Distribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="K-Means Cluster Projection (PCA 2D)"
            subtitle="Interactive scatter of standardized Recency, log(Frequency) & log(Monetary) features"
          />
          <div className="h-[320px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" />
                <XAxis type="number" dataKey="pca_x" name="PCA 1" tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="number" dataKey="pca_y" name="PCA 2" tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <ZAxis type="number" dataKey="monetary" range={[30, 180]} name="Monetary" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as (typeof data.scatter_sample)[number];
                    return (
                      <div className="rounded-xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-navy-850/95 p-3 text-xs shadow-xl">
                        <p className="font-semibold text-slate-900 dark:text-white">{p.full_name}</p>
                        <p className="text-[11px] font-medium" style={{ color: colorByLabel[p.segment_label] }}>
                          {p.segment_label} (RFM {p.rfm_score})
                        </p>
                        <div className="mt-1.5 space-y-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
                          <p>Recency: {p.recency_days} days</p>
                          <p>Frequency: {p.frequency} orders</p>
                          <p>Monetary: {formatCurrency(p.monetary, currency)}</p>
                          <p>Channel: {p.acquisition_channel}</p>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {data.segments.map((seg) => (
                  <Scatter
                    key={seg.cluster_id}
                    name={seg.label}
                    data={data.scatter_sample.filter((pt) => pt.cluster_id === seg.cluster_id)}
                    fill={seg.color}
                    fillOpacity={0.78}
                  />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Segment Distribution & Revenue Share" subtitle="Customer count vs revenue contribution" />
          <div className="h-[190px] px-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.segments} dataKey="customer_count" nameKey="label" cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={3} stroke="none">
                  {data.segments.map((s) => (
                    <Cell key={s.cluster_id} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v} customers`} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 px-5 pb-5">
            {data.segments.map((s) => (
              <div key={s.cluster_id} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.label}
                </span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  {s.share_pct}% users •{' '}
                  <strong className="text-slate-900 dark:text-white">{s.revenue_share_pct}% rev</strong>
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Actionable Segment Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.segments.map((seg) => (
          <Card key={seg.cluster_id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: seg.color }} />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{seg.label}</h3>
              </div>
              <Badge tone="neutral">{seg.customer_count} customers ({seg.share_pct}%)</Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{seg.description}</p>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="surface-elevated rounded-xl py-2 px-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Avg Recency</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">{seg.avg_recency_days}d</p>
              </div>
              <div className="surface-elevated rounded-xl py-2 px-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Avg Frequency</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">{seg.avg_frequency}x</p>
              </div>
              <div className="surface-elevated rounded-xl py-2 px-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Avg Monetary</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(seg.avg_monetary, currency, { compact: true })}
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-brand-blue/20 bg-brand-blue/5 p-3 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
              <strong className="text-brand-electric dark:text-blue-300">Recommended Playbook: </strong>
              {seg.recommended_action}
            </div>
          </Card>
        ))}
      </div>

      {/* R, F, M Histograms */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {[
          { title: 'Recency Distribution', subtitle: 'Days since last completed order', data: data.recency_distribution, color: '#3B82F6' },
          { title: 'Frequency Distribution', subtitle: 'Orders per customer', data: data.frequency_distribution, color: '#8B5CF6' },
          { title: 'Monetary Distribution', subtitle: 'Cumulative spend per customer', data: data.monetary_distribution, color: '#10B981' },
        ].map((chart) => (
          <Card key={chart.title}>
            <CardHeader title={chart.title} subtitle={chart.subtitle} />
            <div className="h-[210px] px-3 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fill: 'var(--chart-axis)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v} customers`} />} />
                  <Bar dataKey="count" name="Customers" fill={chart.color} radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        ))}
      </div>

      {/* Elbow / Silhouette Evaluation + Top Customers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader title="Cluster Validation Curve" subtitle="Silhouette score across candidate k values" />
          <div className="h-[230px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.elbow_metrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="k" tickFormatter={(v) => `k=${v}`} tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => v.toFixed(3)} />} />
                <Line type="monotone" dataKey="silhouette" name="Silhouette Score" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="px-5 pb-4 text-[11px] text-slate-500 dark:text-slate-400">{data.methodology_note}</p>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader title="Top 10 Highest-Value Customers" subtitle="Synthetic CRM profiles ranked by cumulative spend" />
          <div className="overflow-x-auto pb-2">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Segment</th>
                  <th className="px-3 py-2.5 font-semibold">RFM</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Recency</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Orders</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Monetary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                {data.top_customers.map((c) => (
                  <tr key={c.customer_id}>
                    <td className="px-5 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{c.full_name}</div>
                      <div className="text-[10px] text-slate-400">{c.customer_code} • {c.region}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorByLabel[c.segment_label] || '#3B82F6' }} />
                        {c.segment_label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-brand-blue">{c.rfm_score}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">{c.recency_days}d</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">{c.frequency}</td>
                    <td className="px-5 py-2.5 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(c.monetary, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </motion.div>
  );
}
