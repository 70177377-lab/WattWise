import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CalendarCheck2, CheckCircle2, Circle, RefreshCw, Sparkles, Target } from 'lucide-react';
import { extractErrorMessage, intelligenceAPI } from '../services/api';
import { useToast } from '../hooks/useToast';
import DemoBanner from '../components/DemoBanner';
import { LoadingCards, LoadingPanel } from '../components/LoadingSkeleton';

export default function PlannerPage() {
  const { openLogModal } = useOutletContext();
  const { showToast } = useToast();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await intelligenceAPI.getSavingPlan();
      setPlan(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load Smart Saving Plan.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await intelligenceAPI.generateSavingPlan();
      setPlan(res.data);
      showToast('Fresh 7-day saving plan generated from your usage patterns!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not generate saving plan.'), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (task) => {
    try {
      const res = await intelligenceAPI.toggleSavingTask(task.id, !task.is_completed);
      setPlan(res.data);
      showToast(
        !task.is_completed ? `${task.day_label} completed!` : `${task.day_label} reopened.`,
        'success'
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not update task status.'), 'error');
    }
  };

  if (loading && !plan) {
    return (
      <div className="space-y-6">
        <LoadingCards count={3} />
        <LoadingPanel height="h-80" />
      </div>
    );
  }

  if (error && !plan) {
    return (
      <div className="saas-card p-8 text-center">
        <p className="text-sm text-rose-400">{error}</p>
        <button onClick={loadPlan} className="saas-btn-primary mt-4">Retry</button>
      </div>
    );
  }

  const progress = plan?.progress || {};
  const tasks = plan?.tasks || [];
  const currency = plan?.currency || '$';

  return (
    <div className="space-y-6">
      {plan?.is_demo && <DemoBanner onLogReading={openLogModal} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <CalendarCheck2 className="h-5 w-5 text-emerald-500" />
            {plan?.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {plan?.summary}
          </p>
        </div>
        <button onClick={handleGenerate} disabled={generating} className="saas-btn-primary">
          <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Building Plan...' : 'Regenerate 7-Day Plan'}
        </button>
      </div>

      {/* Plan Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
            Weekly Target Savings
          </p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-emerald-500">
            -{plan?.target_weekly_kwh_savings} <span className="text-xs font-normal text-slate-400">kWh/week</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Estimated {currency}{plan?.estimated_weekly_cost_savings} saved ({plan?.target_reduction_pct}% target)
          </p>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
            Daily Baseline
          </p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            {plan?.baseline_daily_kwh} <span className="text-xs font-normal text-slate-400">kWh/day</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {plan?.is_demo ? 'Demo Baseline Estimate' : 'From your logged readings'}
          </p>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              7-Day Completion
            </p>
            <Target className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-cyan-400">
            {progress.completed_tasks} / {progress.total_tasks}
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${progress.completion_pct || 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* 7-Day Task List */}
      <div className="space-y-3">
        {tasks.map((task) => (
          <div
            key={task.id}
            onClick={() => handleToggleTask(task)}
            className={`saas-card-hover flex cursor-pointer items-start justify-between gap-4 p-4 sm:p-5 ${
              task.is_completed ? 'border-emerald-500/40 bg-emerald-500/5' : ''
            }`}
          >
            <div className="flex items-start gap-3.5">
              <button
                type="button"
                className="mt-0.5 text-emerald-500"
                aria-label={`Toggle ${task.day_label}`}
              >
                {task.is_completed ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                ) : (
                  <Circle className="h-6 w-6 text-slate-400" />
                )}
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-500">
                    {task.day_label}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-navy-800 dark:text-slate-300">
                    {task.focus_category}
                  </span>
                </div>
                <h3
                  className={`mt-1.5 text-sm font-bold ${
                    task.is_completed
                      ? 'text-slate-400 line-through'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {task.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {task.action_detail}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <span className="block font-mono text-xs font-bold text-emerald-500">
                -{task.estimated_kwh_savings} kWh
              </span>
              <span className="block font-mono text-[11px] text-slate-400">
                ~{currency}{task.estimated_cost_savings.toFixed(2)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Sparkles className="h-4 w-4 text-emerald-500" />
        <span>Task completion status is saved to your WattWise account and persists across sessions.</span>
      </div>
    </div>
  );
}
