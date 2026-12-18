import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Info, Play, Sliders, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { extractErrorMessage, intelligenceAPI } from '../services/api';
import { useToast } from '../hooks/useToast';
import DemoBanner from '../components/DemoBanner';
import { LoadingCards, LoadingPanel } from '../components/LoadingSkeleton';

const SCENARIO_COLORS = {
  current: '#355E58',
  simulated: '#B89D47',
  best_case: '#CFB97E',
  high_usage: '#C97B63',
};

export default function SimulatorPage() {
  const { openLogModal } = useOutletContext();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [controls, setControls] = useState([]);
  const [extraReduction, setExtraReduction] = useState(0);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const loadBaseline = useCallback(async () => {
    setLoading(true);
    try {
      const res = await intelligenceAPI.getBillSimulator();
      setData(res.data);
      setControls(res.data.appliance_controls || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load Future Bill Simulator.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBaseline();
  }, [loadBaseline]);

  const handleHourChange = (applianceId, newHours) => {
    setControls((prev) =>
      prev.map((c) => (c.id === applianceId ? { ...c, simulated_hours: Number(newHours) } : c))
    );
  };

  const handleRunSimulation = async () => {
    setSimulating(true);
    try {
      const res = await intelligenceAPI.runBillSimulator({
        appliance_adjustments: controls.map((c) => ({
          appliance_id: c.id,
          daily_hours: Number(c.simulated_hours),
          quantity: Number(c.simulated_quantity),
        })),
        extra_reduction_pct: Number(extraReduction),
      });
      setData(res.data);
      showToast('Scenario simulation updated.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Simulation failed.'), 'error');
    } finally {
      setSimulating(false);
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

  const meta = data?.forecast_meta || {};
  const scenarios = data?.scenarios || [];
  const currency = data?.currency || '$';

  return (
    <div className="space-y-6">
      {data?.using_demo_data && <DemoBanner onLogReading={openLogModal} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <TrendingUp className="h-5 w-5 text-emerald-500" />
            AI Future Bill Simulator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Model: <span className="font-mono">{meta.model_used}</span> • Confidence: <strong>{meta.confidence}</strong> • Backtest MAE:{' '}
            <strong>{meta.selected_mae_kwh ?? 'N/A'} kWh/day</strong>
          </p>
        </div>

        <button onClick={handleRunSimulation} disabled={simulating} className="saas-btn-primary">
          <Play className="h-4 w-4" />
          {simulating ? 'Simulating...' : 'Run Scenario Simulation'}
        </button>
      </div>

      {/* 4 Scenario Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {scenarios.map((sc) => (
          <div key={sc.key} className="saas-card p-5">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              {sc.label}
            </p>
            <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
              {currency}{sc.estimated_bill.toFixed(2)}
            </p>
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="font-mono text-slate-500 dark:text-slate-400">{sc.units_kwh} kWh</span>
              {sc.delta_vs_current !== 0 && (
                <span className={`font-mono font-bold ${sc.delta_vs_current < 0 ? 'text-emerald-500' : 'text-amber-400'}`}>
                  {sc.delta_vs_current < 0 ? '-' : '+'}{currency}{Math.abs(sc.delta_vs_current).toFixed(2)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Interactive Appliance Sliders */}
        <div className="saas-card p-6 lg:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Sliders className="h-4 w-4 text-emerald-500" />
            Adjust Appliance Daily Hours
          </h3>

          <div className="mb-5 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-navy-950/70">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                General Conservation Buffer
              </span>
              <span className="font-mono font-bold text-emerald-500">-{extraReduction}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="40"
              step="1"
              value={extraReduction}
              onChange={(e) => setExtraReduction(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-500"
            />
          </div>

          <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
            {controls.length === 0 ? (
              <p className="text-xs text-slate-400">Add appliances in Appliance Monitoring to tune device hours.</p>
            ) : (
              controls.map((app) => (
                <div key={app.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{app.name}</span>
                    <span className="font-mono text-emerald-500">
                      {app.simulated_hours}h/day <span className="text-slate-400">(was {app.current_hours}h)</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="24"
                    step="0.5"
                    value={app.simulated_hours}
                    onChange={(e) => handleHourChange(app.id, e.target.value)}
                    className="w-full accent-emerald-500"
                  />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Scenario Chart + Model Backtest & Limitations */}
        <div className="saas-card flex flex-col justify-between p-6 lg:col-span-3">
          <div>
            <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
              Scenario Bill Comparison ({currency})
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scenarios} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => `${currency}${Number(val).toFixed(2)}`}
                    contentStyle={{
                      backgroundColor: '#132622',
                      borderColor: 'rgba(207,185,126,0.45)',
                      borderRadius: '10px',
                      color: '#F4EFE0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="estimated_bill" name="Estimated Bill" radius={[6, 6, 0, 0]}>
                    {scenarios.map((entry) => (
                      <Cell key={entry.key} fill={SCENARIO_COLORS[entry.key] || '#B89D47'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-navy-950/70">
            <p className="text-slate-700 dark:text-slate-200">{data?.narrative}</p>
            <div className="flex items-start gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <ul className="list-disc pl-4 space-y-0.5">
                {(meta.limitations || []).map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
                <li>{data?.disclaimer}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
