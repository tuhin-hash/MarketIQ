import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import type { CampaignItem, CampaignStatus, ChannelPerformanceItem } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface CampaignFormModalProps {
  open: boolean;
  onClose: () => void;
  channels: ChannelPerformanceItem[];
  editingCampaign: CampaignItem | null;
  onSaved: (message: string) => void;
}

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-navy-850 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20';

const labelCls = 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300';

export function CampaignFormModal({ open, onClose, channels, editingCampaign, onSaved }: CampaignFormModalProps) {
  const isEdit = Boolean(editingCampaign);
  const [name, setName] = useState('');
  const [channelId, setChannelId] = useState<number>(channels[0]?.id ?? 1);
  const [status, setStatus] = useState<CampaignStatus>('active');
  const [objective, setObjective] = useState('Conversions');
  const [region, setRegion] = useState('North America');
  const [targetAudience, setTargetAudience] = useState('High-Intent Buyers');
  const [budget, setBudget] = useState('25000');
  const [targetRoas, setTargetRoas] = useState('3.5');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  // Optional initial metrics on create
  const [initImp, setInitImp] = useState('0');
  const [initClicks, setInitClicks] = useState('0');
  const [initConv, setInitConv] = useState('0');
  const [initSpend, setInitSpend] = useState('0');
  const [initRev, setInitRev] = useState('0');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingCampaign) {
      setName(editingCampaign.name);
      setChannelId(editingCampaign.channel_id);
      setStatus(editingCampaign.status);
      setObjective(editingCampaign.objective);
      setRegion(editingCampaign.region);
      setTargetAudience(editingCampaign.target_audience);
      setBudget(String(editingCampaign.budget));
      setTargetRoas(String(editingCampaign.target_roas));
      setStartDate(editingCampaign.start_date);
      setEndDate(editingCampaign.end_date);
      setNotes(editingCampaign.notes || '');
    } else {
      const today = new Date();
      const plus30 = new Date();
      plus30.setDate(today.getDate() + 30);
      setName('');
      setChannelId(channels[0]?.id ?? 1);
      setStatus('active');
      setObjective('Conversions');
      setRegion('North America');
      setTargetAudience('High-Intent Digital Buyers');
      setBudget('25000');
      setTargetRoas('3.5');
      setStartDate(today.toISOString().slice(0, 10));
      setEndDate(plus30.toISOString().slice(0, 10));
      setNotes('');
      setInitImp('0');
      setInitClicks('0');
      setInitConv('0');
      setInitSpend('0');
      setInitRev('0');
    }
  }, [open, editingCampaign, channels]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 3) {
      setError('Campaign name must be at least 3 characters.');
      return;
    }
    if (endDate < startDate) {
      setError('End date must be on or after start date.');
      return;
    }
    const imp = Number(initImp) || 0;
    const clk = Number(initClicks) || 0;
    const conv = Number(initConv) || 0;
    if (!isEdit && (clk > imp || conv > clk)) {
      setError('Initial funnel must satisfy: Impressions ≥ Clicks ≥ Conversions.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit && editingCampaign) {
        await api.updateCampaign(editingCampaign.id, {
          name: name.trim(),
          channel_id: Number(channelId),
          status,
          objective: objective.trim(),
          region: region.trim(),
          target_audience: targetAudience.trim(),
          budget: Number(budget),
          target_roas: Number(targetRoas),
          start_date: startDate,
          end_date: endDate,
          notes: notes.trim(),
        });
        onSaved('Campaign updated successfully.');
      } else {
        await api.createCampaign({
          name: name.trim(),
          channel_id: Number(channelId),
          status,
          objective: objective.trim(),
          region: region.trim(),
          target_audience: targetAudience.trim(),
          budget: Number(budget),
          target_roas: Number(targetRoas),
          start_date: startDate,
          end_date: endDate,
          notes: notes.trim(),
          initial_impressions: imp,
          initial_clicks: clk,
          initial_conversions: conv,
          initial_spend: Number(initSpend) || 0,
          initial_revenue: Number(initRev) || 0,
        });
        onSaved('Campaign created and saved to PostgreSQL.');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save campaign.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Campaign — ${editingCampaign?.code}` : 'Create New Campaign'}
      subtitle="All changes persist immediately to PostgreSQL and recompute KPIs."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="camp-name">Campaign Name *</label>
            <input
              id="camp-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q1 Search — Enterprise Retargeting"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-channel">Marketing Platform *</label>
            <select id="camp-channel" value={channelId} onChange={(e) => setChannelId(Number(e.target.value))} className={inputCls}>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-status">Status *</label>
            <select id="camp-status" value={status} onChange={(e) => setStatus(e.target.value as CampaignStatus)} className={inputCls}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-objective">Objective</label>
            <select id="camp-objective" value={objective} onChange={(e) => setObjective(e.target.value)} className={inputCls}>
              <option value="Conversions">Conversions</option>
              <option value="Sales">Sales</option>
              <option value="Lead Gen">Lead Gen</option>
              <option value="Traffic">Traffic</option>
              <option value="Awareness">Awareness</option>
              <option value="Retention">Retention</option>
            </select>
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-region">Region</label>
            <select id="camp-region" value={region} onChange={(e) => setRegion(e.target.value)} className={inputCls}>
              <option value="North America">North America</option>
              <option value="India">India</option>
              <option value="Europe">Europe</option>
              <option value="APAC">APAC</option>
              <option value="Global">Global</option>
            </select>
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-budget">Total Budget (USD) *</label>
            <input
              id="camp-budget"
              type="number"
              min="0"
              step="100"
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-roas">Target ROAS (x)</label>
            <input
              id="camp-roas"
              type="number"
              min="0"
              step="0.1"
              value={targetRoas}
              onChange={(e) => setTargetRoas(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-start">Start Date *</label>
            <input id="camp-start" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls} htmlFor="camp-end">End Date *</label>
            <input id="camp-end" type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="camp-audience">Target Audience</label>
            <input
              id="camp-audience"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        {!isEdit && (
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-navy-850/60 p-4">
            <p className="mb-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
              Optional Initial Performance Baseline (day 1 record)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className={labelCls} htmlFor="init-imp">Impressions</label>
                <input id="init-imp" type="number" min="0" value={initImp} onChange={(e) => setInitImp(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="init-clk">Clicks</label>
                <input id="init-clk" type="number" min="0" value={initClicks} onChange={(e) => setInitClicks(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="init-conv">Conversions</label>
                <input id="init-conv" type="number" min="0" value={initConv} onChange={(e) => setInitConv(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="init-spend">Spend ($)</label>
                <input id="init-spend" type="number" min="0" step="0.01" value={initSpend} onChange={(e) => setInitSpend(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="init-rev">Revenue ($)</label>
                <input id="init-rev" type="number" min="0" step="0.01" value={initRev} onChange={(e) => setInitRev(e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>
        )}

        <div>
          <label className={labelCls} htmlFor="camp-notes">Strategy Notes</label>
          <textarea
            id="camp-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Creative hypothesis, bidding strategy, or landing page notes..."
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Save Changes' : 'Create Campaign'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
