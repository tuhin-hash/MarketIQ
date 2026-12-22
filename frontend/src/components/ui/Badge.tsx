import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type BadgeTone = 'neutral' | 'blue' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';

const toneMap: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/5 dark:text-slate-300 dark:border-white/10',
  blue: 'bg-blue-500/10 text-blue-700 border-blue-500/25 dark:text-blue-300',
  violet: 'bg-violet-500/10 text-violet-700 border-violet-500/25 dark:text-violet-300',
  emerald: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300',
  amber: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-300',
  rose: 'bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-300',
  cyan: 'bg-cyan-500/10 text-cyan-700 border-cyan-500/25 dark:text-cyan-300',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        toneMap[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const tone: BadgeTone =
    s === 'active' || s === 'applied' || s === 'positive' || s === 'top'
      ? 'emerald'
      : s === 'paused' || s === 'warning' || s === 'average'
      ? 'amber'
      : s === 'completed' || s === 'strong' || s === 'opportunity'
      ? 'blue'
      : s === 'critical' || s === 'underperforming'
      ? 'rose'
      : 'neutral';
  const dotColor =
    tone === 'emerald'
      ? 'bg-emerald-500'
      : tone === 'amber'
      ? 'bg-amber-500'
      : tone === 'blue'
      ? 'bg-blue-500'
      : tone === 'rose'
      ? 'bg-rose-500'
      : 'bg-slate-400';

  return (
    <Badge tone={tone}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dotColor)} />
      {status.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())}
    </Badge>
  );
}
