import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, RefreshCw, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { extractErrorMessage, intelligenceAPI } from '../services/api';
import DemoBanner from '../components/DemoBanner';
import { LoadingCards, LoadingPanel } from '../components/LoadingSkeleton';

export default function DetectivePage() {
  const { openLogModal } = useOutletContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetective = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await intelligenceAPI.getDetective();
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to run Energy Detective analysis.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDetective();
    window.addEventListener('wattwise-data-updated', loadDetective);
    return () => window.removeEventListener('wattwise-data-updated', loadDetective);
  }, [loadDetective]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <LoadingCards count={3} />
        <LoadingPanel height="h-72" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="saas-card p-8 text-center">
        <p className="text-sm text-rose-400">{error}</p>
        <button onClick={loadDetective} className="saas-btn-primary mt-4">Retry</button>
      </div>
    );
  }

  const anomalies = data?.anomalies || [];
  const model = data?.model_info || {};
  const stats = data?.baseline_stats || {};

  const sevBadge = {
    high: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    medium: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    low: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    none: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  }[data?.severity || 'none'];

  return (
    <div className="space-y-6">
      {data?.using_demo_data && <DemoBanner onLogReading={openLogModal} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <Search className="h-5 w-5 text-emerald-500" />
            AI Energy Detective
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Statistical rolling baseline, Z-score/IQR, and gated Isolation Forest anomaly detection
          </p>
        </div>
        <button onClick={loadDetective} disabled={loading} className="saas-btn-secondary py-2 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-scan Baseline
        </button>
      </div>

      {/* Status Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Anomaly Status</p>
          <div className="mt-2 flex items-center gap-2">
            {data?.anomaly_detected ? (
              <ShieldAlert className="h-6 w-6 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
            )}
            <span className="text-xl font-extrabold text-slate-900 dark:text-white">
              {data?.anomaly_detected ? 'Anomaly Detected' : 'Normal Pattern'}
            </span>
          </div>
          <span className={`mt-2 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${sevBadge}`}>
            Severity: {data?.severity}
          </span>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">7-Day Rolling Avg</p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.rolling_7d_mean_kwh} <span className="text-xs font-normal text-slate-400">kWh/day</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            IQR upper bound: {stats.iqr_upper_bound_kwh} kWh
          </p>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Detection Engine</p>
          <p className="mt-2 text-sm font-bold text-emerald-500">
            {model.ml_trained_on_real_data ? 'Isolation Forest + Z-Score/IQR' : 'Statistical Z-Score & IQR'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Real days: {model.real_records_count} • Baseline MAE: {model.baseline_mae_kwh ?? 'N/A'} kWh
          </p>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Flagged Events</p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-amber-400">
            {anomalies.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Source: {data?.explanation_source === 'openai' ? 'OpenAI Narrative' : 'Statistical Summary'}
          </p>
        </div>
      </div>

      {/* Explanation & Action Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="saas-card p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-emerald-500" />
              Investigation Findings
            </h3>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-500">
              {data?.explanation_source === 'openai' ? 'AI Explanation' : 'Computed Analysis'}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {data?.possible_explanation}
          </p>
          <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
            <strong>Recommended Action:</strong> {data?.recommended_action}
          </div>
        </div>

        {/* Anomaly Chart */}
        <div className="saas-card p-5 sm:p-6">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Measured vs Expected Baseline (Flagged Targets)
          </h3>
          {anomalies.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-xs text-emerald-400">
              All monitored days and appliances fall within normal statistical bounds.
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={anomalies} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                  <XAxis dataKey="affected_target" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#132622',
                      borderColor: 'rgba(207,185,126,0.45)',
                      borderRadius: '10px',
                      color: '#F4EFE0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="expected_baseline_kwh" name="Expected Baseline (kWh)" fill="#355E58" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="measured_kwh" name="Measured / Est. (kWh)" fill="#CFB97E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Anomaly Detail Table */}
      {anomalies.length > 0 && (
        <div className="saas-card overflow-hidden">
          <div className="border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Detected Anomalies
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-navy-950/80 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Affected Period / Appliance</th>
                  <th className="px-5 py-3 font-semibold">Measured</th>
                  <th className="px-5 py-3 font-semibold">Expected Baseline</th>
                  <th className="px-5 py-3 font-semibold">Deviation</th>
                  <th className="px-5 py-3 font-semibold">Severity</th>
                  <th className="px-5 py-3 font-semibold">Method / Label</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {anomalies.map((a, idx) => (
                  <tr key={`${a.affected_target}-${idx}`}>
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{a.affected_target}</td>
                    <td className="px-5 py-3 font-mono font-bold text-amber-400">{a.measured_kwh} kWh</td>
                    <td className="px-5 py-3 font-mono text-slate-500 dark:text-slate-300">{a.expected_baseline_kwh} kWh</td>
                    <td className="px-5 py-3 font-mono text-rose-400">+{a.deviation_pct}%</td>
                    <td className="px-5 py-3 uppercase font-bold">{a.severity}</td>
                    <td className="px-5 py-3 text-slate-400">
                      {a.detected_by} ({a.data_label})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">{data?.disclaimer}</p>
    </div>
  );
}
