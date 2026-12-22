import { Database } from 'lucide-react';

export function DataSourceBanner({ message }: { message?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 px-3.5 py-2 text-[11px] text-slate-600 dark:text-slate-300">
      <Database className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
      <span>
        <strong className="font-semibold text-slate-800 dark:text-white">Synthetic Demo Dataset:</strong>{' '}
        {message ||
          'Metrics are calculated live from PostgreSQL synthetic records. No external Google, Meta, or LinkedIn API connections are claimed.'}
      </span>
    </div>
  );
}
