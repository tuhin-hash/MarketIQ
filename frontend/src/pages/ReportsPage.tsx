import { motion } from 'framer-motion';
import { Download, FileSpreadsheet, FileText, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate, formatPercent, formatRoas } from '../lib/format';
import type {
  ChannelPerformanceItem,
  ReportHistoryItem,
  ReportPreviewResponse,
  ReportType,
} from '../types';

const REPORT_TYPES: Array<{ id: ReportType; label: string; desc: string }> = [
  { id: 'campaign_performance', label: 'Campaign Performance', desc: 'Full campaign funnel, CTR, CPC, CPA, CVR & ROAS' },
  { id: 'channel_performance', label: 'Channel Performance', desc: 'Aggregated KPIs across all 5 marketing platforms' },
  { id: 'roi_summary', label: 'ROI & ROAS Summary', desc: 'Budget utilisation, net profit, target vs actual ROAS' },
  { id: 'date_range_executive', label: 'Date-Range Executive', desc: 'Board-ready performance readout for selected dates' },
];

export function ReportsPage() {
  const { currency } = useAuth();
  const { notify } = useToast();

  const [reportType, setReportType] = useState<ReportType>('campaign_performance');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [channelId, setChannelId] = useState('');
  const [channels, setChannels] = useState<ChannelPerformanceItem[]>([]);

  const [preview, setPreview] = useState<ReportPreviewResponse | null>(null);
  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'pdf' | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const items = await api.getReportHistory();
      setHistory(items);
    } catch {
      // handled cleanly by toast if needed
    }
  }, []);

  const loadPreview = useCallback(async () => {
    try {
      const p = await api.previewReport({
        report_type: reportType,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        channel_id: channelId ? Number(channelId) : undefined,
      });
      setPreview(p);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load preview.', 'error');
    }
  }, [reportType, startDate, endDate, channelId, notify]);

  useEffect(() => {
    api.getChannels().then((r) => setChannels(r.channels)).catch(() => {});
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  async function handleExport(format: 'csv' | 'pdf') {
    setExportingFormat(format);
    try {
      const fileName = await api.exportReport({
        title: title.trim() || undefined,
        report_type: reportType,
        report_format: format,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        channel_id: channelId ? Number(channelId) : undefined,
      });
      notify(`Exported ${fileName}`, 'success');
      loadHistory();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExportingFormat(null);
    }
  }

  async function handleRedownload(item: ReportHistoryItem) {
    try {
      await api.downloadReportFromHistory(item.id, item.file_name);
      notify(`Downloaded ${item.file_name}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  }

  async function handleDeleteHistory(id: number) {
    try {
      await api.deleteReportHistory(id);
      notify('Removed report history record.', 'info');
      loadHistory();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-navy-850 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Reports &amp; Exports</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Generate live campaign, channel, and ROI reports in formula-safe CSV or executive-styled PDF formats
        </p>
      </div>

      {/* Builder Card */}
      <Card className="p-5 space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {REPORT_TYPES.map((rt) => {
            const active = reportType === rt.id;
            return (
              <button
                key={rt.id}
                onClick={() => setReportType(rt.id)}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-brand-blue bg-brand-blue/10 shadow-sm'
                    : 'border-slate-200 dark:border-white/10 hover:border-brand-blue/35'
                }`}
              >
                <p className={`text-xs font-bold ${active ? 'text-brand-electric dark:text-blue-300' : 'text-slate-900 dark:text-white'}`}>
                  {rt.label}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{rt.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500" htmlFor="rep-title">Custom Title</label>
            <input
              id="rep-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional report title..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500" htmlFor="rep-ch">Platform</label>
            <select id="rep-ch" value={channelId} onChange={(e) => setChannelId(e.target.value)} className={inputCls}>
              <option value="">All Platforms</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500" htmlFor="rep-start">Start Date</label>
            <input id="rep-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500" htmlFor="rep-end">End Date</label>
            <input id="rep-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 dark:border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums text-slate-600 dark:text-slate-300">
            <span>Rows: <strong className="text-slate-900 dark:text-white">{preview?.row_count ?? 0}</strong></span>
            <span>Spend: <strong className="text-slate-900 dark:text-white">{formatCurrency(preview?.summary.spend, currency, { compact: true })}</strong></span>
            <span>Revenue: <strong className="text-slate-900 dark:text-white">{formatCurrency(preview?.summary.revenue, currency, { compact: true })}</strong></span>
            <span>ROAS: <strong className="text-emerald-600 dark:text-emerald-400">{formatRoas(preview?.summary.roas)}</strong></span>
            <span>ROI: <strong className="text-slate-900 dark:text-white">{formatPercent(preview?.summary.roi, 1)}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" loading={exportingFormat === 'csv'} onClick={() => handleExport('csv')}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
              Export CSV
            </Button>
            <Button loading={exportingFormat === 'pdf'} onClick={() => handleExport('pdf')}>
              <FileText className="h-4 w-4" />
              Generate PDF Report
            </Button>
          </div>
        </div>
      </Card>

      {/* Live Data Preview */}
      {preview && preview.rows.length > 0 && (
        <Card>
          <CardHeader title={`Live Preview: ${preview.title}`} subtitle={`Showing up to 12 of ${preview.row_count} rows`} />
          <div className="overflow-x-auto pb-2">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
                <tr>
                  {preview.columns.slice(0, 10).map((col) => (
                    <th key={col} className="whitespace-nowrap px-4 py-2.5 font-semibold">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                {preview.rows.slice(0, 12).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    {preview.columns.slice(0, 10).map((col) => (
                      <td key={col} className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-700 dark:text-slate-200">
                        {row[col] === null || row[col] === undefined ? '—' : String(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Report History */}
      <Card>
        <CardHeader title="Export History" subtitle="Persisted in PostgreSQL report_history table with instant re-download" />
        {history.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No reports generated yet" description="Export a CSV or PDF report above to populate history." />
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Report Title</th>
                  <th className="px-3 py-3 font-semibold">Type</th>
                  <th className="px-3 py-3 font-semibold">Format</th>
                  <th className="px-3 py-3 font-semibold">Date Range</th>
                  <th className="px-3 py-3 text-right font-semibold">Rows</th>
                  <th className="px-3 py-3 font-semibold">Generated</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{item.title}</div>
                      <div className="text-[10px] font-mono text-slate-400">{item.file_name}</div>
                    </td>
                    <td className="px-3 py-3 capitalize text-slate-600 dark:text-slate-300">
                      {item.report_type.replace(/_/g, ' ')}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={item.report_format === 'pdf' ? 'violet' : 'emerald'}>
                        {item.report_format.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-slate-500 dark:text-slate-400">
                      {item.start_date && item.end_date
                        ? `${formatDate(item.start_date)} – ${formatDate(item.end_date)}`
                        : 'All dates'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{item.row_count}</td>
                    <td className="px-3 py-3 text-slate-500 dark:text-slate-400">{formatDate(item.created_at)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => handleRedownload(item)}>
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                        <button
                          onClick={() => handleDeleteHistory(item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          title="Delete history record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </motion.div>
  );
}
