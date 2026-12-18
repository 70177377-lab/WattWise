export default function EfficiencyGauge({ score = 80 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const getGrade = (val) => {
    if (val >= 85) return { label: 'Optimal', color: '#CFB97E', badge: 'text-emerald-400 bg-emerald-500/15' };
    if (val >= 70) return { label: 'Efficient', color: '#B89D47', badge: 'text-cyan-400 bg-cyan-500/15' };
    if (val >= 50) return { label: 'Moderate', color: '#5D948B', badge: 'text-amber-400 bg-amber-500/15' };
    return { label: 'Needs Attention', color: '#F43F5E', badge: 'text-rose-400 bg-rose-500/15' };
  };

  const grade = getGrade(clamped);

  return (
    <div className="flex items-center gap-5">
      <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            className="text-slate-200 dark:text-navy-800"
          />
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke={grade.color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
            {clamped}
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            / 100
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${grade.badge}`}>
          {grade.label}
        </span>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Computed from your monthly usage target, peak-hour share, and applied saving actions.
        </p>
      </div>
    </div>
  );
}
