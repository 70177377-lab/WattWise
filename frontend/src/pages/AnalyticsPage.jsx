import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Cpu,
  Plus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { energyAPI, extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import DemoBanner from '../components/DemoBanner';
import { LoadingCards, LoadingPanel } from '../components/LoadingSkeleton';

export default function AnalyticsPage() {
  const { openLogModal } = useOutletContext();
  const { showToast } = useToast();

  const [analytics, setAnalytics] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsRes, listRes] = await Promise.all([
        energyAPI.getAnalytics(),
        energyAPI.listConsumption(),
      ]);
      setAnalytics(analyticsRes.data);
      setRecords(listRes.data.items || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load energy analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    window.addEventListener('wattwise-data-updated', loadData);
    return () => window.removeEventListener('wattwise-data-updated', loadData);
  }, [loadData]);

  const handleDeleteRecord = async (id) => {
    if (id < 0) return;
    try {
      await energyAPI.deleteConsumption(id);
      showToast('Consumption reading deleted.', 'success');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete reading.'), 'error');
    }
  };

  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <LoadingCards count={4} />
        <LoadingPanel height="h-80" />
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="saas-card p-8 text-center">
        <p className="text-sm text-rose-400">{error}</p>
        <button onClick={loadData} className="saas-btn-primary mt-4">
          Retry
        </button>
      </div>
    );
  }

  const summary = analytics?.summary || {};
  const prediction = analytics?.prediction || {};
  const currency = analytics?.currency || '$';
  const trendSeries = analytics?.trend_series || [];
  const alerts = analytics?.unusual_usage_alerts || [];
  const applianceInsights = analytics?.appliance_insights || [];

  return (
    <div className="space-y-6">
      {analytics?.using_demo_data && <DemoBanner onLogReading={openLogModal} />}

      {/* Header Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Consumption Intelligence & Predictions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {prediction.methodology}
          </p>
        </div>
        <button onClick={openLogModal} className="saas-btn-primary">
          <Plus className="h-4 w-4" />
          Add Daily Reading
        </button>
      </div>

      {/* Summary & Forecast Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Daily Average
          </p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary.average_daily_kwh} <span className="text-xs font-medium text-slate-400">kWh/day</span>
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Range: {summary.min_daily_kwh} – {summary.max_daily_kwh} kWh
          </p>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Predicted Monthly Usage
          </p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-emerald-500">
            {prediction.predicted_monthly_kwh} <span className="text-xs font-medium text-slate-400">kWh</span>
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Est. Bill: {currency}{prediction.predicted_monthly_bill} ({prediction.confidence})
          </p>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Usage Trend
          </p>
          <div className="mt-2 flex items-center gap-2">
            {summary.trend_direction === 'decreasing' ? (
              <TrendingDown className="h-6 w-6 text-emerald-500" />
            ) : (
              <TrendingUp className="h-6 w-6 text-amber-400" />
            )}
            <span className="text-2xl font-extrabold capitalize text-slate-900 dark:text-white">
              {summary.trend_direction}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Slope: {summary.daily_slope_kwh > 0 ? '+' : ''}{summary.daily_slope_kwh} kWh/day
          </p>
        </div>

        <div className="saas-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Peak vs Off-Peak
          </p>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-cyan-400">
            {summary.total_peak_kwh} <span className="text-xs font-medium text-slate-400">kWh peak</span>
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Off-peak: {summary.total_off_peak_kwh} kWh
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="saas-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <BarChart3 className="h-5 w-5 text-emerald-500" />
              Consumption vs Rolling Baseline
            </h3>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trendSeries} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#132622',
                    borderColor: 'rgba(207,185,126,0.45)',
                    borderRadius: '12px',
                    color: '#F4EFE0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="kwh" name="Daily kWh" fill="#B89D47" radius={[6, 6, 0, 0]} />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  name="Mean Baseline"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="saas-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-5 w-5 text-cyan-400" />
              Peak vs Off-Peak Load Split
            </h3>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendSeries.slice(-14)} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#132622',
                    borderColor: 'rgba(207,185,126,0.45)',
                    borderRadius: '12px',
                    color: '#F4EFE0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="peak_kwh" stackId="a" name="Peak kWh" fill="#CFB97E" radius={[0, 0, 0, 0]} />
                <Bar dataKey="off_peak_kwh" stackId="a" name="Off-Peak kWh" fill="#355E58" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Unusual Usage Alerts + Appliance Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="saas-card p-5 sm:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            Unusual Usage Alerts
          </h3>
          {alerts.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-400">
              No statistical consumption anomalies detected across your recorded window.
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert, i) => (
                <div
                  key={`${alert.date}-${i}`}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between font-bold text-amber-400">
                    <span>{alert.date}</span>
                    <span className="uppercase">{alert.severity} Spike</span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">{alert.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="saas-card p-5 sm:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Cpu className="h-5 w-5 text-emerald-500" />
            Appliance Efficiency Insights
          </h3>
          {applianceInsights.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add appliances on the Appliance Monitoring page to see efficiency share insights.
            </p>
          ) : (
            <div className="space-y-3">
              {applianceInsights.map((app) => (
                <div key={app.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {app.name} <span className="text-slate-400">({app.category})</span>
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {app.monthly_kwh} kWh/mo • {app.share_percentage}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                      style={{ width: `${Math.min(100, app.share_percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Logged Readings Table */}
      <div className="saas-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Consumption History ({records.length} entries)
          </h3>
          <span className="text-xs text-slate-400">
            {analytics?.using_demo_data ? 'Demo baseline entries' : 'Your saved meter logs'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-navy-950/80 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Total (kWh)</th>
                <th className="px-5 py-3 font-semibold">Peak</th>
                <th className="px-5 py-3 font-semibold">Off-Peak</th>
                <th className="px-5 py-3 font-semibold">Source</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {records.slice(0, 15).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-850/40">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                    {r.date}
                    {r.is_demo && (
                      <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500">
                        Demo
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 font-mono font-semibold text-emerald-500">
                    {r.kwh_consumed} kWh
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-600 dark:text-slate-300">
                    {r.peak_kwh} kWh
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-600 dark:text-slate-300">
                    {r.off_peak_kwh} kWh
                  </td>
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400">{r.source}</td>
                  <td className="px-5 py-3 text-right">
                    {r.id > 0 ? (
                      <button
                        onClick={() => handleDeleteRecord(r.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
                        title="Delete record"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">Sample</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
