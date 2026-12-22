import { motion } from 'framer-motion';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  GitCompareArrows,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CampaignCompareModal } from '../components/campaigns/CampaignCompareModal';
import { CampaignDetailDrawer } from '../components/campaigns/CampaignDetailDrawer';
import { CampaignFormModal } from '../components/campaigns/CampaignFormModal';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatCurrency, formatNumber, formatPercent, formatRoas } from '../lib/format';
import type {
  CampaignCompareResponse,
  CampaignDetail,
  CampaignItem,
  ChannelPerformanceItem,
} from '../types';

export function CampaignsPage() {
  const { currency, compactTables } = useAuth();
  const { notify } = useToast();

  const [channels, setChannels] = useState<ChannelPerformanceItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [channelId, setChannelId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CampaignItem | null>(null);
  const [deleting, setDeleting] = useState<CampaignItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [compareData, setCompareData] = useState<CampaignCompareResponse | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  const [detailCampaign, setDetailCampaign] = useState<CampaignDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    api
      .getChannels()
      .then((res) => setChannels(res.channels))
      .catch(() => {});
  }, []);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCampaigns({
        search: search || undefined,
        channel_id: channelId ? Number(channelId) : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 12,
      });
      setCampaigns(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaigns.');
    } finally {
      setLoading(false);
    }
  }, [search, channelId, statusFilter, startDate, endDate, sortBy, sortDir, page]);

  useEffect(() => {
    const t = setTimeout(loadCampaigns, 180);
    return () => clearTimeout(t);
  }, [loadCampaigns]);

  function toggleSort(col: string) {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  }

  function toggleSelect(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 5 ? prev : [...prev, id]
    );
  }

  async function handleCompare() {
    if (selectedIds.length < 2) return;
    try {
      const res = await api.compareCampaigns(selectedIds);
      setCompareData(res);
      setCompareOpen(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Comparison failed.', 'error');
    }
  }

  async function openDetail(id: number) {
    setDetailLoading(true);
    setDetailCampaign(null);
    try {
      const d = await api.getCampaign(id);
      setDetailCampaign(d);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load campaign details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.deleteCampaign(deleting.id);
      notify(`Deleted "${deleting.name}".`, 'success');
      setSelectedIds((prev) => prev.filter((id) => id !== deleting.id));
      setDeleting(null);
      loadCampaigns();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  }

  const pyCell = compactTables ? 'py-2' : 'py-3';
  const inputCls =
    'rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-navy-850 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Campaign Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {total} campaigns stored in PostgreSQL • Select 2–5 campaigns to compare side by side
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.length >= 2 && (
            <Button variant="secondary" onClick={handleCompare}>
              <GitCompareArrows className="h-4 w-4 text-brand-blue" />
              Compare ({selectedIds.length})
            </Button>
          )}
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Campaign
          </Button>
        </div>
      </div>

      {/* Filters bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search campaign name, code, region..."
              className={`${inputCls} w-full pl-8`}
            />
          </div>

          <select
            aria-label="Filter by platform"
            value={channelId}
            onChange={(e) => {
              setChannelId(e.target.value);
              setPage(1);
            }}
            className={`${inputCls} lg:col-span-2`}
          >
            <option value="">All Platforms</option>
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={`${inputCls} lg:col-span-2`}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
            <option value="draft">Draft</option>
          </select>

          <input
            type="date"
            aria-label="Start date filter"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className={`${inputCls} lg:col-span-2`}
          />

          <input
            type="date"
            aria-label="End date filter"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className={`${inputCls} lg:col-span-2`}
          />
        </div>
      </Card>

      {/* Table */}
      <Card>
        {loading && campaigns.length === 0 ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : error ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={loadCampaigns} />
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No matching campaigns"
              description="Try clearing your search or filters, or create a new marketing campaign."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setChannelId('');
                    setStatusFilter('all');
                    setStartDate('');
                    setEndDate('');
                  }}
                >
                  Reset Filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <span className="sr-only">Select</span>
                    </th>
                    <th className="px-3 py-3 font-semibold">
                      <button onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Campaign <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 font-semibold">Platform</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">
                      <button onClick={() => toggleSort('budget')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Budget <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold">
                      <button onClick={() => toggleSort('spend')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Spend <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold">
                      <button onClick={() => toggleSort('revenue')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Revenue <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold">Imp.</th>
                    <th className="px-3 py-3 text-right font-semibold">Clicks</th>
                    <th className="px-3 py-3 text-right font-semibold">Conv.</th>
                    <th className="px-3 py-3 text-right font-semibold">
                      <button onClick={() => toggleSort('roas')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        ROAS <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                  {campaigns.map((c) => {
                    const checked = selectedIds.includes(c.id);
                    return (
                      <tr
                        key={c.id}
                        className={`transition hover:bg-slate-50/80 dark:hover:bg-white/[0.02] ${
                          checked ? 'bg-brand-blue/[0.05]' : ''
                        }`}
                      >
                        <td className={`px-4 ${pyCell}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelect(c.id)}
                            aria-label={`Select ${c.name} for comparison`}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-brand-blue focus:ring-brand-blue"
                          />
                        </td>
                        <td className={`px-3 ${pyCell}`}>
                          <button
                            onClick={() => openDetail(c.id)}
                            className="text-left font-semibold text-slate-900 dark:text-white hover:text-brand-blue transition"
                          >
                            {c.name}
                          </button>
                          <div className="text-[11px] font-mono text-slate-400">
                            {c.code} • {c.region}
                          </div>
                        </td>
                        <td className={`px-3 ${pyCell}`}>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.channel_color }} />
                            {c.channel_name}
                          </span>
                        </td>
                        <td className={`px-3 ${pyCell}`}>
                          <StatusBadge status={c.status} />
                        </td>
                        <td className={`px-3 ${pyCell} text-right tabular-nums text-slate-600 dark:text-slate-300`}>
                          {formatCurrency(c.budget, currency, { compact: true })}
                        </td>
                        <td className={`px-3 ${pyCell} text-right tabular-nums text-slate-700 dark:text-slate-200`}>
                          {formatCurrency(c.metrics.spend, currency, { compact: true })}
                        </td>
                        <td className={`px-3 ${pyCell} text-right font-semibold tabular-nums text-slate-900 dark:text-white`}>
                          {formatCurrency(c.metrics.revenue, currency, { compact: true })}
                        </td>
                        <td className={`px-3 ${pyCell} text-right tabular-nums text-slate-500 dark:text-slate-400`}>
                          {formatNumber(c.metrics.impressions, { compact: true })}
                        </td>
                        <td className={`px-3 ${pyCell} text-right tabular-nums text-slate-500 dark:text-slate-400`}>
                          {formatNumber(c.metrics.clicks, { compact: true })}
                        </td>
                        <td className={`px-3 ${pyCell} text-right tabular-nums text-slate-700 dark:text-slate-300`}>
                          {formatNumber(c.metrics.conversions)}
                        </td>
                        <td className={`px-3 ${pyCell} text-right tabular-nums`}>
                          <span
                            className={`font-semibold ${
                              (c.metrics.roas ?? 0) >= c.target_roas
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : (c.metrics.roas ?? 0) > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {formatRoas(c.metrics.roas)}
                          </span>
                          <div className="text-[10px] text-slate-400">CTR {formatPercent(c.metrics.ctr, 1)}</div>
                        </td>
                        <td className={`px-4 ${pyCell}`}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openDetail(c.id)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-blue dark:hover:bg-white/10"
                              title="View daily trend"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setEditing(c);
                                setFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-blue dark:hover:bg-white/10"
                              title="Edit campaign"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleting(c)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-500"
                              title="Delete campaign"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-200/80 dark:border-white/10 px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Page <strong className="text-slate-800 dark:text-white">{page}</strong> of {totalPages} ({total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <CampaignFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        channels={channels}
        editingCampaign={editing}
        onSaved={(msg) => {
          notify(msg, 'success');
          loadCampaigns();
        }}
      />

      <CampaignCompareModal open={compareOpen} onClose={() => setCompareOpen(false)} data={compareData} />

      <CampaignDetailDrawer
        campaign={detailCampaign}
        loading={detailLoading}
        onClose={() => {
          setDetailCampaign(null);
          setDetailLoading(false);
        }}
      />

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Campaign"
        subtitle="This permanently removes the campaign and its daily performance metrics."
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Are you sure you want to delete <strong className="text-slate-900 dark:text-white">{deleting?.name}</strong>?
          This action cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleteBusy} onClick={confirmDelete}>
            Delete Permanently
          </Button>
        </div>
      </Modal>
    </motion.div>
  );
}
