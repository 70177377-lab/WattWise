export function LoadingCards({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="saas-card animate-pulse p-5">
          <div className="h-3 w-28 rounded bg-slate-200 dark:bg-navy-800" />
          <div className="mt-4 h-8 w-36 rounded bg-slate-200 dark:bg-navy-800" />
          <div className="mt-4 h-3 w-24 rounded bg-slate-200 dark:bg-navy-800" />
        </div>
      ))}
    </div>
  );
}

export function LoadingPanel({ height = 'h-72' }) {
  return (
    <div className={`saas-card animate-pulse p-6 ${height}`}>
      <div className="h-4 w-44 rounded bg-slate-200 dark:bg-navy-800" />
      <div className="mt-6 h-4/5 w-full rounded-xl bg-slate-100 dark:bg-navy-800/70" />
    </div>
  );
}
