import { TrendingDown, TrendingUp } from 'lucide-react';

export default function StatCard({
  title,
  value,
  unit = '',
  subtitle,
  icon: Icon,
  trend,
  trendLabel,
  accent = 'emerald',
}) {
  const accentMap = {
    emerald: 'from-emerald-500/20 to-teal-500/5 text-emerald-500 border-emerald-500/20',
    cyan: 'from-cyan-500/20 to-sky-500/5 text-cyan-400 border-cyan-500/20',
    amber: 'from-amber-500/20 to-orange-500/5 text-amber-400 border-amber-500/20',
    violet: 'from-violet-500/20 to-indigo-500/5 text-violet-400 border-violet-500/20',
  };

  const positiveIsGood = typeof trend === 'number';

  return (
    <div className="saas-card-hover group relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
            <span className="tabular-nums text-xl font-bold tracking-tight text-slate-900 dark:text-white xl:text-2xl">
              {value}
            </span>
            {unit && (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {unit}
              </span>
            )}
          </div>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${accentMap[accent] || accentMap.emerald} transition-transform duration-200 group-hover:scale-105`}
        >
          {Icon && <Icon className="h-4.5 w-4.5" />}
        </div>
      </div>

      {(subtitle || positiveIsGood) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          {positiveIsGood && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                trend >= 0
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
              }`}
            >
              {trend >= 0 ? (
                <TrendingDown className="h-3 w-3" />
              ) : (
                <TrendingUp className="h-3 w-3" />
              )}
              {Math.abs(trend)}%
            </span>
          )}
          <span className="text-slate-500 dark:text-slate-400">
            {trendLabel || subtitle}
          </span>
        </div>
      )}
    </div>
  );
}
