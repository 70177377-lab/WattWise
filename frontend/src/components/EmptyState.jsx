export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="saas-card flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {actionLabel && onAction && (
        <button onClick={onAction} className="saas-btn-primary mt-5">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
