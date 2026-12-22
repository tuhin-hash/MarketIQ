import { cn } from '../../lib/utils';

export function MarketIQLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-electric via-brand-blue to-brand-violet shadow-glow">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 17v-5" />
          <path d="M9 17V9" />
          <path d="M14 17v-6" />
          <path d="M19 17V6" />
          <path d="M4 11l5-3 5 3 5-5" strokeWidth="1.8" className="opacity-90" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className={cn('text-[17px] font-bold tracking-tight text-slate-900 dark:text-white')}>
            Market<span className="bg-gradient-to-r from-brand-blue to-brand-iris bg-clip-text text-transparent">IQ</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Analytics Suite
          </span>
        </div>
      )}
    </div>
  );
}
