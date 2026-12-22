import { cn } from '../../lib/utils';

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  valueFormatter?: (value: number, name: string) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-navy-850/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md">
      {label && <p className="mb-1.5 font-semibold text-slate-900 dark:text-white">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const name = String(entry.name ?? entry.dataKey ?? 'Value');
          const raw = Number(entry.value ?? 0);
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className={cn('h-2 w-2 rounded-full')} style={{ backgroundColor: entry.color || '#3B82F6' }} />
                {name}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                {valueFormatter ? valueFormatter(raw, name) : raw.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
