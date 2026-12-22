import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatCurrency, formatRoas } from '../lib/format';
import type { InsightsOverview } from '../types';

export function InsightsPage() {
  const { currency } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<InsightsOverview | null>(null);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getInsights({
        severity: severityFilter !== 'all' ? severityFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI insights.');
    } finally {
      setLoading(false);
    }
  }, [severityFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await api.generateInsights({ use_ollama: true });
      setData(res);
      const mode = res.engine.active_mode === 'ollama' ? `Ollama (${res.engine.configured_model})` : 'Deterministic Analytics Engine';
      notify(`Refreshed insights using ${mode}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Insight generation failed.', 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function handleStatus(id: number, status: 'applied' | 'dismissed' | 'open') {
    try {
      await api.updateInsightStatus(id, status);
      notify(`Insight marked as ${status}.`, 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  }

  if (loading && !data) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">AI Marketing Insights</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Evidence-backed recommendations with local Ollama integration and deterministic analytics fallback
          </p>
        </div>

        <Button onClick={handleGenerate} loading={generating}>
          <RefreshCw className="h-4 w-4" />
          Regenerate Insights
        </Button>
      </div>

      {/* Engine Status Banner */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                data.engine.active_mode === 'ollama'
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-violet-500/15 text-violet-500'
              }`}
            >
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {data.engine.active_mode === 'ollama'
                    ? `Local Ollama Active (${data.engine.configured_model})`
                    : 'Deterministic Analytics Fallback Active'}
                </h3>
                <Badge tone={data.engine.active_mode === 'ollama' ? 'emerald' : 'violet'}>
                  {data.engine.active_mode === 'ollama' ? 'LLM Connected' : 'Rule + Stats Engine'}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{data.engine.status_message}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs tabular-nums">
            <div className="text-center">
              <p className="font-bold text-slate-900 dark:text-white text-base">{data.summary_counts.open ?? 0}</p>
              <p className="text-[10px] text-slate-400 uppercase">Open</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-rose-500 text-base">{data.summary_counts.critical ?? 0}</p>
              <p className="text-[10px] text-slate-400 uppercase">Critical</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-blue-500 text-base">{data.summary_counts.opportunities ?? 0}</p>
              <p className="text-[10px] text-slate-400 uppercase">Opportunities</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-emerald-500 text-base">{data.summary_counts.applied ?? 0}</p>
              <p className="text-[10px] text-slate-400 uppercase">Applied</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 surface-card p-1">
          {['all', 'critical', 'warning', 'opportunity', 'positive'].map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                severityFilter === sev
                  ? 'bg-gradient-to-r from-brand-electric to-brand-violet text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter insights by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-white/12 surface-card px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="applied">Applied</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      {/* Insight Cards */}
      {data.insights.length === 0 ? (
        <EmptyState
          title="No insights match the current filter"
          description="Try resetting filters or clicking Regenerate Insights to run a fresh PostgreSQL audit."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.insights.map((ins) => (
            <Card key={ins.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ins.severity} />
                    <Badge tone="neutral">{ins.category.replace(/_/g, ' ')}</Badge>
                    <Badge tone={ins.source === 'ollama' ? 'emerald' : 'violet'}>
                      <Sparkles className="h-3 w-3" /> {ins.source === 'ollama' ? ins.model_name || 'Ollama' : 'Analytics AI'}
                    </Badge>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                    {(ins.confidence * 100).toFixed(0)}% conf.
                  </span>
                </div>

                <h3 className="mt-3 text-[15px] font-semibold text-slate-900 dark:text-white">{ins.title}</h3>
                {(ins.campaign_name || ins.channel_name) && (
                  <p className="mt-0.5 text-[11px] text-brand-blue">
                    {ins.campaign_name ? `${ins.campaign_name} • ` : ''}
                    {ins.channel_name}
                  </p>
                )}

                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{ins.summary}</p>

                <div className="mt-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-navy-850/70 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Recommendation</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">{ins.recommendation}</p>
                </div>

                {ins.expected_impact && (
                  <p className="mt-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Impact Estimate: {ins.expected_impact}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-white/10 pt-3">
                <StatusBadge status={ins.status} />
                <div className="flex items-center gap-1.5">
                  {ins.status !== 'applied' && (
                    <Button size="sm" variant="secondary" onClick={() => handleStatus(ins.id, 'applied')}>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Mark Applied
                    </Button>
                  )}
                  {ins.status !== 'dismissed' && (
                    <Button size="sm" variant="ghost" onClick={() => handleStatus(ins.id, 'dismissed')}>
                      <XCircle className="h-3.5 w-3.5" /> Dismiss
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Budget Reallocation Plan */}
      {data.budget_reallocation.length > 0 && (
        <Card>
          <CardHeader
            title="Directional Budget Reallocation Plan"
            subtitle="Shifts 20% from below-target paid campaigns into proven high-ROAS winners (analytical estimate)"
          />
          <div className="overflow-x-auto pb-2">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Campaign</th>
                  <th className="px-3 py-3 font-semibold">Channel</th>
                  <th className="px-3 py-3 text-right font-semibold">Current ROAS</th>
                  <th className="px-3 py-3 text-right font-semibold">Current Spend</th>
                  <th className="px-3 py-3 text-right font-semibold">Suggested Shift</th>
                  <th className="px-3 py-3 text-right font-semibold">Projected Spend</th>
                  <th className="px-5 py-3 font-semibold">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                {data.budget_reallocation.map((r) => {
                  const isIncrease = r.recommended_delta > 0;
                  return (
                    <tr key={r.campaign_id}>
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{r.campaign_name}</td>
                      <td className="px-3 py-3 text-slate-500 dark:text-slate-400">{r.channel_name}</td>
                      <td className="px-3 py-3 text-right tabular-nums font-medium">{formatRoas(r.current_roas)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(r.current_spend, currency)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span
                          className={`inline-flex items-center gap-0.5 font-semibold ${
                            isIncrease ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIncrease ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                          {isIncrease ? '+' : ''}
                          {formatCurrency(r.recommended_delta, currency)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(r.projected_spend, currency)}
                      </td>
                      <td className="max-w-xs px-5 py-3 text-[11px] text-slate-500 dark:text-slate-400">{r.rationale}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-start gap-2 border-t border-slate-200/80 dark:border-white/10 px-5 py-3 text-[11px] text-slate-500 dark:text-slate-400">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>{data.disclaimer}</span>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
