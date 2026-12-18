import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, ClipboardCheck, Info, Plus, ShieldCheck, X } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { extractErrorMessage, intelligenceAPI } from '../services/api';
import { useToast } from '../hooks/useToast';
import EmptyState from '../components/EmptyState';
import { LoadingCards } from '../components/LoadingSkeleton';

export default function ApplianceHealthPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [snapTarget, setSnapTarget] = useState(null);
  const [snapForm, setSnapForm] = useState({ daily_hours: '', notes: '' });
  const [savingSnap, setSavingSnap] = useState(false);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await intelligenceAPI.getApplianceHealth();
      setData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load Appliance Health Advisor.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const openSnapshotModal = (app) => {
    setSnapTarget(app);
    setSnapForm({ daily_hours: String(app.current_daily_kwh > 0 ? '' : '1'), notes: '' });
  };

  const handleSaveSnapshot = async (e) => {
    e.preventDefault();
    if (!snapTarget) return;
    setSavingSnap(true);
    try {
      const res = await intelligenceAPI.logApplianceSnapshot(snapTarget.appliance_id, {
        daily_hours: Number(snapForm.daily_hours),
        notes: snapForm.notes,
      });
      setData(res.data);
      setSnapTarget(null);
      showToast(`Snapshot logged for ${snapTarget.name}.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to log snapshot.'), 'error');
    } finally {
      setSavingSnap(false);
    }
  };

  if (loading && !data) {
    return <LoadingCards count={3} />;
  }

  const appliances = data?.appliances || [];
  const summary = data?.summary || {};

  const statusConfig = {
    optimal: { label: 'Optimal', cls: 'bg-emerald-500/15 text-emerald-400', Icon: CheckCircle2 },
    watch: { label: 'Elevated Watch', cls: 'bg-amber-500/15 text-amber-400', Icon: AlertCircle },
    inefficient_pattern: { label: 'Possible Inefficiency', cls: 'bg-rose-500/15 text-rose-400', Icon: AlertCircle },
    paused: { label: 'Paused', cls: 'bg-slate-500/15 text-slate-400', Icon: Activity },
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-800 dark:text-cyan-200 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400 sm:mt-0" />
        <p>{data?.disclaimer}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Monitored Appliances</p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary.total_appliances || 0}
          </p>
        </div>
        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Within Baseline</p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-emerald-500">
            {summary.optimal_count || 0}
          </p>
        </div>
        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Flagged for Review</p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-amber-400">
            {summary.flagged_count || 0}
          </p>
        </div>
      </div>

      <div className="saas-card p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          Advisor Summary
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{data?.advisor_summary}</p>
      </div>

      {appliances.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No appliances found"
          description="Add appliances on the Appliance Monitoring page to evaluate per-appliance consumption history."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {appliances.map((app) => {
            const cfg = statusConfig[app.health_status] || statusConfig.optimal;
            const StatusIcon = cfg.Icon;
            return (
              <div key={app.appliance_id} className="saas-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cfg.cls}`}>
                        <StatusIcon className="h-3 w-3" />
                        {cfg.label}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-navy-800 dark:text-slate-300">
                        {app.data_label}
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                      {app.name} <span className="text-xs font-normal text-slate-400">({app.category})</span>
                    </h4>
                  </div>

                  <button
                    onClick={() => openSnapshotModal(app)}
                    className="saas-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log Snapshot
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-950/70">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Current Est.</p>
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {app.current_daily_kwh} kWh/d
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Baseline</p>
                    <p className="font-mono text-sm font-bold text-cyan-400">
                      {app.historical_baseline_kwh} kWh/d
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Drift</p>
                    <p
                      className={`font-mono text-sm font-bold ${
                        app.deviation_pct >= 12 ? 'text-amber-400' : 'text-emerald-500'
                      }`}
                    >
                      {app.deviation_pct > 0 ? '+' : ''}{app.deviation_pct}%
                    </p>
                  </div>
                </div>

                {app.history_series && app.history_series.length >= 2 && (
                  <div className="mt-4 h-28">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={app.history_series} margin={{ top: 5, right: 8, left: -24, bottom: 0 }}>
                        <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#132622',
                            borderColor: 'rgba(207,185,126,0.45)',
                            borderRadius: '8px',
                            color: '#F4EFE0',
                            fontSize: '11px',
                          }}
                        />
                        <Line type="monotone" dataKey="daily_kwh" name="Daily kWh" stroke="#CFB97E" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {app.recommendation}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Snapshot Modal */}
      {snapTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="saas-card w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Log Check-In: {snapTarget.name}
              </h3>
              <button onClick={() => setSnapTarget(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSnapshot} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Current Daily Usage Hours (0–24) *
                </label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.1"
                  required
                  placeholder="e.g. 5.5"
                  value={snapForm.daily_hours}
                  onChange={(e) => setSnapForm({ ...snapForm, daily_hours: e.target.value })}
                  className="saas-input"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Inspection / Habit Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cleaned AC filter today"
                  value={snapForm.notes}
                  onChange={(e) => setSnapForm({ ...snapForm, notes: e.target.value })}
                  className="saas-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSnapTarget(null)} className="saas-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={savingSnap} className="saas-btn-primary">
                  {savingSnap ? 'Saving...' : 'Save Snapshot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
