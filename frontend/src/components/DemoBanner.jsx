import { FlaskConical, Plus } from 'lucide-react';

export default function DemoBanner({ onLogReading, compact = false }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500">
          <FlaskConical className="h-4 w-4" />
        </div>
        <div>
          <span className="font-semibold">Demo Data Active: </span>
          <span className="text-xs sm:text-sm opacity-90">
            {compact
              ? 'Showing sample household baseline until you log your first electricity reading.'
              : 'Currently displaying clearly labeled sample baseline data. Add your first actual meter reading to switch seamlessly to live personal analytics.'}
          </span>
        </div>
      </div>
      {onLogReading && (
        <button
          onClick={onLogReading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
        >
          <Plus className="h-3.5 w-3.5" />
          Log Real Reading
        </button>
      )}
    </div>
  );
}
