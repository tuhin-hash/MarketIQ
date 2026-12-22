import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Info, Minus, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface KpiCardProps {
  label: string;
  value: string;
  delta?: number | null;
  deltaLabel?: string;
  invertDeltaColor?: boolean;
  icon: LucideIcon;
  accent?: 'blue' | 'violet' | 'emerald' | 'amber' | 'cyan' | 'rose';
  formulaHint?: string;
  sublabel?: string;
  delay?: number;
}

const accentBg: Record<string, string> = {
  blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  cyan: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
  rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
};

export function KpiCard({
  label,
  value,
  delta,
  deltaLabel = 'vs prev period',
  invertDeltaColor = false,
  icon: Icon,
  accent = 'blue',
  formulaHint,
  sublabel,
  delay = 0,
}: KpiCardProps) {
  const hasDelta = delta !== undefined && delta !== null && !Number.isNaN(delta);
  const isPositive = hasDelta && delta > 0;
  const isNegative = hasDelta && delta < 0;
  const isGood = invertDeltaColor ? isNegative : isPositive;
  const isBad = invertDeltaColor ? isPositive : isNegative;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="surface-card group relative overflow-hidden rounded-2xl p-4 shadow-card dark:shadow-card-dark transition-all duration-200 hover:border-brand-blue/35"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
          {formulaHint && (
            <span title={formulaHint} className="cursor-help text-slate-400 transition hover:text-brand-blue">
              <Info className="h-3 w-3" />
            </span>
          )}
        </div>
        <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', accentBg[accent])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-2.5 text-[21px] xl:text-[23px] font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
        {value}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        {hasDelta ? (
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                isGood && 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                isBad && 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                !isGood && !isBad && 'bg-slate-500/10 text-slate-500 dark:text-slate-400'
              )}
            >
              {isPositive ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : isNegative ? (
                <ArrowDownRight className="h-3 w-3" />
              ) : (
                <Minus className="h-3 w-3" />
              )}
              {Math.abs(delta).toFixed(1)}%
            </span>
            <span className="truncate text-[11px] text-slate-400">{deltaLabel}</span>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">{sublabel || 'Calculated from DB'}</span>
        )}
      </div>
    </motion.div>
  );
}
