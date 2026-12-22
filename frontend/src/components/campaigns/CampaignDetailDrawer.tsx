import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Globe, Target, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate, formatNumber, formatPercent, formatRoas, formatShortPeriod } from '../../lib/format';
import type { CampaignDetail } from '../../types';
import { Badge, StatusBadge } from '../ui/Badge';
import { ChartTooltip } from '../ui/ChartTooltip';

export function CampaignDetailDrawer({
  campaign,
  loading,
  onClose,
}: {
  campaign: CampaignDetail | null;
  loading: boolean;
  onClose: () => void;
}) {
  const { currency } = useAuth();
  const isOpen = Boolean(campaign) || loading;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="surface-card relative z-10 flex h-full w-full max-w-2xl flex-col overflow-hidden border-l border-slate-200 dark:border-white/10 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-white/10 px-6 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-slate-400">{campaign?.code || 'Loading...'}</p>
                <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                  {campaign?.name || 'Campaign Details'}
                </h2>
                {campaign && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StatusBadge status={campaign.status} />
                    <Badge tone="blue">{campaign.channel_name}</Badge>
                    <StatusBadge status={campaign.performance_tier} />
                  </div>
                )}
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {loading || !campaign ? (
                <div className="space-y-3">
                  <div className="skeleton-shimmer h-24 rounded-xl" />
                  <div className="skeleton-shimmer h-64 rounded-xl" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" /> {formatDate(campaign.start_date)} – {formatDate(campaign.end_date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5" /> {campaign.region}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5" /> Target ROAS: {formatRoas(campaign.target_roas)}
                    </span>
                  </div>

                  {/* Budget Utilization Bar */}
                  <div className="surface-elevated rounded-xl p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300">Budget Utilisation</span>
                      <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(campaign.metrics.spend, currency)} / {formatCurrency(campaign.budget, currency)} (
                        {formatPercent(campaign.metrics.budget_utilization, 1)})
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-electric to-brand-violet transition-all"
                        style={{ width: `${Math.min(100, campaign.metrics.budget_utilization ?? 0)}%` }}
                      />
                    </div>
                  </div>

                  {/* KPI grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { k: 'Revenue', v: formatCurrency(campaign.metrics.revenue, currency, { compact: true }) },
                      { k: 'ROAS', v: formatRoas(campaign.metrics.roas) },
                      { k: 'ROI', v: formatPercent(campaign.metrics.roi, 1) },
                      { k: 'Conversions', v: formatNumber(campaign.metrics.conversions) },
                      { k: 'Impressions', v: formatNumber(campaign.metrics.impressions, { compact: true }) },
                      { k: 'Clicks', v: formatNumber(campaign.metrics.clicks, { compact: true }) },
                      { k: 'CTR', v: formatPercent(campaign.metrics.ctr) },
                      { k: 'CPA', v: formatCurrency(campaign.metrics.cpa, currency) },
                    ].map((stat) => (
                      <div key={stat.k} className="surface-elevated rounded-xl p-3">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{stat.k}</p>
                        <p className="mt-1 text-base font-bold text-slate-900 dark:text-white tabular-nums">{stat.v}</p>
                      </div>
                    ))}
                  </div>

                  {/* Daily Trend */}
                  {campaign.daily_trend.length > 0 && (
                    <div className="surface-elevated rounded-xl p-4">
                      <h4 className="mb-3 text-xs font-semibold text-slate-900 dark:text-white">
                        Daily Spend vs Revenue ({campaign.daily_trend.length} days)
                      </h4>
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={campaign.daily_trend.slice(-90)}>
                            <defs>
                              <linearGradient id="cdRev" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.35} />
                                <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                              </linearGradient>
                              <linearGradient id="cdSpend" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.3} />
                                <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                            <XAxis
                              dataKey="metric_date"
                              tickFormatter={formatShortPeriod}
                              tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
                              axisLine={false}
                              tickLine={false}
                              minTickGap={22}
                            />
                            <YAxis tick={{ fill: 'var(--chart-axis)', fontSize: 10 }} axisLine={false} tickLine={false} />
                            <Tooltip content={<ChartTooltip valueFormatter={(v) => formatCurrency(v, currency)} />} />
                            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#8B5CF6" fill="url(#cdRev)" strokeWidth={2} />
                            <Area type="monotone" dataKey="spend" name="Spend" stroke="#3B82F6" fill="url(#cdSpend)" strokeWidth={2} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {campaign.notes && (
                    <div className="surface-elevated rounded-xl p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Strategy Notes</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{campaign.notes}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
