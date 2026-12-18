import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bot,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  DollarSign,
  Flame,
  Lightbulb,
  MessageSquareHeart,
  Percent,
  Search,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardAPI, extractErrorMessage, intelligenceAPI, recommendationAPI } from '../services/api';
import { useToast } from '../hooks/useToast';
import StatCard from '../components/StatCard';
import EfficiencyGauge from '../components/EfficiencyGauge';
import DemoBanner from '../components/DemoBanner';
import { LoadingCards, LoadingPanel } from '../components/LoadingSkeleton';

export default function DashboardPage() {
  const { openLogModal } = useOutletContext();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState(null);
  const [aiSuite, setAiSuite] = useState({ detective: null, plan: null, sim: null, health: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async (selectedPeriod) => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardAPI.get(selectedPeriod);
      setData(res.data);
      // Load AI Intelligence Suite overview cards without blocking main dashboard
      Promise.allSettled([
        intelligenceAPI.getDetective(),
        intelligenceAPI.getSavingPlan(),
        intelligenceAPI.getBillSimulator(),
        intelligenceAPI.getApplianceHealth(),
      ]).then(([det, pln, sim, hlt]) => {
        setAiSuite({
          detective: det.status === 'fulfilled' ? det.value.data : null,
          plan: pln.status === 'fulfilled' ? pln.value.data : null,
          sim: sim.status === 'fulfilled' ? sim.value.data : null,
          health: hlt.status === 'fulfilled' ? hlt.value.data : null,
        });
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(period);
  }, [period, fetchDashboard]);

  useEffect(() => {
    const refresh = () => fetchDashboard(period);
    window.addEventListener('wattwise-data-updated', refresh);
    return () => window.removeEventListener('wattwise-data-updated', refresh);
  }, [period, fetchDashboard]);

  const handleApplyRecommendation = async (recId) => {
    try {
      await recommendationAPI.updateStatus(recId, 'applied');
      showToast('Recommendation marked as applied! Efficiency score updated.', 'success');
      fetchDashboard(period);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update recommendation.'), 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <LoadingCards count={4} />
        <LoadingPanel height="h-80" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="saas-card p-8 text-center">
        <p className="text-sm font-medium text-rose-400">{error}</p>
        <button onClick={() => fetchDashboard(period)} className="saas-btn-primary mt-4">
          Retry
        </button>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const currency = data?.currency || '$';
  const chartSeries = data?.chart?.series || [];
  const activities = data?.recent_activity || [];
  const recs = data?.recommendations || [];

  return (
    <div className="space-y-6">
      {data?.using_demo_data && <DemoBanner onLogReading={openLogModal} />}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Consumption"
          value={Number(kpis.total_consumption_kwh || 0).toLocaleString()}
          unit="kWh"
          icon={Zap}
          accent="emerald"
          subtitle={`Across ${kpis.days_recorded || 0} recorded day(s)`}
        />
        <StatCard
          title="Est. Monthly Bill"
          value={`${currency}${Number(kpis.estimated_monthly_bill || 0).toFixed(2)}`}
          icon={DollarSign}
          accent="cyan"
          subtitle="Estimate based on configured tariff"
        />
        <StatCard
          title="Daily Usage"
          value={Number(kpis.daily_usage_kwh || 0).toFixed(1)}
          unit="kWh"
          icon={Flame}
          accent="amber"
          subtitle={`Avg ${Number(kpis.daily_average_kwh || 0).toFixed(1)} kWh/day`}
        />
        <StatCard
          title="Monthly Usage"
          value={Number(kpis.monthly_usage_kwh || 0).toFixed(1)}
          unit="kWh"
          icon={Calendar}
          accent="violet"
          subtitle={`Target limit: ${kpis.monthly_limit_kwh || 650} kWh`}
        />
        <StatCard
          title="Electricity Saving"
          value={`${kpis.saving_percentage >= 0 ? '+' : ''}${Number(kpis.saving_percentage || 0).toFixed(1)}%`}
          icon={Percent}
          accent="emerald"
          trend={Number(kpis.saving_percentage || 0)}
          trendLabel={kpis.saving_percentage >= 0 ? 'reduced vs prior baseline' : 'above prior baseline'}
        />
      </div>

      {/* Main Chart + Efficiency Score */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="saas-card p-5 sm:p-6 lg:col-span-2">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Electricity Consumption Overview
                </h2>
                {data?.using_demo_data && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-500">
                    Demo
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track kilowatt-hour usage trends across daily, weekly, and monthly windows
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-navy-950">
              {['daily', 'weekly', 'monthly'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    period === p
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="kwhGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#CFB97E" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#CFB97E" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="peakGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#355E58" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#355E58" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kWh"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#132622',
                    borderColor: 'rgba(207,185,126,0.45)',
                    borderRadius: '12px',
                    color: '#F4EFE0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="kwh"
                  name="Total kWh"
                  stroke="#CFB97E"
                  strokeWidth={2.5}
                  fill="url(#kwhGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="peak_kwh"
                  name="Peak kWh"
                  stroke="#5D948B"
                  strokeWidth={1.8}
                  fill="url(#peakGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Energy Efficiency Score Card */}
        <div className="saas-card flex flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI Energy Efficiency Score
              </h2>
              <Bot className="h-5 w-5 text-emerald-500" />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Real-time efficiency rating for your household profile
            </p>
            <div className="my-6">
              <EfficiencyGauge score={kpis.ai_efficiency_score || 0} />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950/70">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Monthly Target Progress</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {Math.round(kpis.monthly_usage_kwh || 0)} / {kpis.monthly_limit_kwh || 650} kWh
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{
                  width: `${Math.min(
                    100,
                    ((kpis.monthly_usage_kwh || 0) / (kpis.monthly_limit_kwh || 650)) * 100
                  )}%`,
                }}
              />
            </div>
            <button
              onClick={() => navigate('/assistant')}
              className="flex w-full items-center justify-between pt-1 text-xs font-semibold text-emerald-500 hover:text-emerald-400"
            >
              <span>Ask AI how to boost your score</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recommendations + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Energy Saving Recommendations */}
        <div className="saas-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-emerald-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Energy Saving Recommendations
              </h2>
            </div>
            <button
              onClick={() => navigate('/recommendations')}
              className="text-xs font-semibold text-emerald-500 hover:text-emerald-400"
            >
              View All
            </button>
          </div>

          <div className="space-y-3">
            {recs.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No active recommendations. Visit Recommendations to generate AI tips.
              </p>
            ) : (
              recs.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-emerald-500/35 dark:border-slate-800/80 dark:bg-navy-950/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-500">
                          {rec.category}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Est. save {rec.estimated_kwh_savings} kWh/mo ({currency}
                          {rec.estimated_cost_savings})
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        {rec.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {rec.description}
                      </p>
                    </div>

                    {rec.status === 'applied' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Applied
                      </span>
                    ) : (
                      <button
                        onClick={() => handleApplyRecommendation(rec.id)}
                        className="shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-500 transition hover:bg-emerald-500 hover:text-slate-950"
                      >
                        Mark Applied
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="saas-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-cyan-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Activity
              </h2>
            </div>
            <button
              onClick={openLogModal}
              className="text-xs font-semibold text-emerald-500 hover:text-emerald-400"
            >
              + Log Reading
            </button>
          </div>

          <div className="space-y-3">
            {activities.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No recent activity yet. Log a reading or add an appliance to begin.
              </p>
            ) : (
              activities.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/60 bg-slate-50/50 px-3.5 py-3 dark:border-slate-800/70 dark:bg-navy-950/50"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {item.action}
                    </p>
                    {item.details && (
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.details}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* AI Intelligence Suite Hub */}
      <div className="saas-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              WattWise AI Intelligence Suite
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Statistical &amp; ML-gated insights computed from your household profile
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <button
            onClick={() => navigate('/detective')}
            className="saas-card-hover p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <Search className="h-5 w-5 text-amber-400" />
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Energy Detective</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {aiSuite.detective
                ? aiSuite.detective.anomaly_detected
                  ? `${aiSuite.detective.anomalies.length} anomaly flagged (${aiSuite.detective.severity})`
                  : 'No anomalies detected'
                : 'Scan spikes & anomalies'}
            </p>
          </button>

          <button
            onClick={() => navigate('/planner')}
            className="saas-card-hover p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <CalendarCheck2 className="h-5 w-5 text-emerald-500" />
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">7-Day Saving Plan</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {aiSuite.plan
                ? `${aiSuite.plan.progress.completed_tasks}/${aiSuite.plan.progress.total_tasks} tasks • -${aiSuite.plan.target_weekly_kwh_savings} kWh`
                : 'Daily personalized tasks'}
            </p>
          </button>

          <button
            onClick={() => navigate('/simulator')}
            className="saas-card-hover p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <TrendingUp className="h-5 w-5 text-cyan-400" />
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Future Bill Simulator</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {aiSuite.sim
                ? `Next mo: ${currency}${aiSuite.sim.scenarios?.[0]?.estimated_bill?.toFixed(2)}`
                : 'Compare bill scenarios'}
            </p>
          </button>

          <button
            onClick={() => navigate('/appliance-health')}
            className="saas-card-hover p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <ShieldCheck className="h-5 w-5 text-violet-400" />
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Appliance Health</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {aiSuite.health
                ? `${aiSuite.health.summary.flagged_count} flagged of ${aiSuite.health.summary.total_appliances}`
                : 'Baseline drift advisor'}
            </p>
          </button>

          <button
            onClick={() => navigate('/coach')}
            className="saas-card-hover p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <MessageSquareHeart className="h-5 w-5 text-emerald-400" />
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">AI Energy Coach</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              English • اردو RTL • Roman Urdu
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}
