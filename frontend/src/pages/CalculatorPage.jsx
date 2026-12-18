import { useCallback, useEffect, useState } from 'react';
import { Calculator, History, Info, Receipt, Zap } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { billAPI, dashboardAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export default function CalculatorPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    units_kwh: '450',
    rate: String(settings.electricity_rate ?? 0.16),
    additional_charges: String(settings.fixed_charge ?? 12),
    tax_percentage: String(settings.tax_percentage ?? 8),
    label: 'Monthly Estimate',
  });
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [calculating, setCalculating] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const res = await billAPI.history();
      setHistory(res.data || []);
    } catch {
      // Ignore silent history fetch errors
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      rate: String(settings.electricity_rate ?? prev.rate),
      additional_charges: String(settings.fixed_charge ?? prev.additional_charges),
      tax_percentage: String(settings.tax_percentage ?? prev.tax_percentage),
    }));
  }, [settings]);

  const handleLoadMonthlyUsage = async () => {
    try {
      const res = await dashboardAPI.get('monthly');
      const kwh = res.data?.kpis?.monthly_usage_kwh;
      if (kwh) {
        setForm((prev) => ({
          ...prev,
          units_kwh: String(kwh),
          label: res.data?.using_demo_data ? 'Demo Monthly Usage Estimate' : 'My Monthly Usage Estimate',
        }));
        showToast(`Loaded ${kwh} kWh from your monthly summary.`, 'info');
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not fetch monthly usage.'), 'error');
    }
  };

  const handleCalculate = async (e) => {
    e.preventDefault();
    setCalculating(true);
    try {
      const res = await billAPI.calculate({
        units_kwh: Number(form.units_kwh),
        rate: Number(form.rate),
        additional_charges: Number(form.additional_charges || 0),
        tax_percentage: Number(form.tax_percentage || 0),
        label: form.label,
        save_history: true,
      });
      setResult(res.data);
      showToast('Bill estimate calculated and saved to history.', 'success');
      loadHistory();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Calculation failed. Check your inputs.'), 'error');
    } finally {
      setCalculating(false);
    }
  };

  const currency = settings.currency || '$';
  const breakdownData = result
    ? [
        { name: 'Energy Cost', value: result.energy_cost, color: '#CFB97E' },
        { name: 'Fixed / Additional', value: result.additional_charges, color: '#355E58' },
        { name: 'Tax', value: result.tax_amount, color: '#B89D47' },
      ].filter((x) => x.value > 0)
    : [];

  return (
    <div className="space-y-6">
      {/* Estimate Disclaimer Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-800 dark:text-cyan-200 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400 sm:mt-0" />
        <p>
          <strong>Estimate Notice:</strong> Tariff rates vary by utility provider and slab. All outputs below are{' '}
          <strong>estimates only</strong>, not official utility bills. Default rates can be customized anytime in Settings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Calculator Form */}
        <div className="saas-card p-6 lg:col-span-3">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Electricity Bill Estimator
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter consumption and configurable utility tariff rates
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLoadMonthlyUsage}
              className="saas-btn-secondary py-2 text-xs"
            >
              <Zap className="h-3.5 w-3.5 text-emerald-500" />
              Use My Monthly Usage
            </button>
          </div>

          <form onSubmit={handleCalculate} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Calculation Label
              </label>
              <input
                type="text"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="saas-input"
                placeholder="e.g. Summer Peak Month"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Units Consumed (kWh) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.units_kwh}
                  onChange={(e) => setForm({ ...form, units_kwh: e.target.value })}
                  className="saas-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Electricity Rate ({currency} / kWh) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={form.rate}
                  onChange={(e) => setForm({ ...form, rate: e.target.value })}
                  className="saas-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Additional Fixed Charges ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.additional_charges}
                  onChange={(e) => setForm({ ...form, additional_charges: e.target.value })}
                  className="saas-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tax / Surcharge (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={form.tax_percentage}
                  onChange={(e) => setForm({ ...form, tax_percentage: e.target.value })}
                  className="saas-input"
                />
              </div>
            </div>

            <button type="submit" disabled={calculating} className="saas-btn-primary w-full py-3">
              {calculating ? 'Calculating...' : 'Calculate Estimated Bill'}
            </button>
          </form>
        </div>

        {/* Result Summary Card */}
        <div className="saas-card flex flex-col justify-between p-6 lg:col-span-2">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Estimated Breakdown
              </h3>
              <Receipt className="h-5 w-5 text-emerald-500" />
            </div>

            {result ? (
              <div className="mt-5 space-y-5">
                <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 to-teal-500/5 p-5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Total Estimated Bill
                  </p>
                  <p className="mt-1 tabular-nums text-4xl font-extrabold text-slate-900 dark:text-white">
                    {currency}{result.total_estimated_bill.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Effective rate: {currency}{result.effective_rate_per_kwh} / kWh
                  </p>
                </div>

                {breakdownData.length > 0 && (
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdownData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={42}
                          outerRadius={66}
                          paddingAngle={4}
                        >
                          {breakdownData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(v) => `${currency}${Number(v).toFixed(2)}`}
                          contentStyle={{
                            backgroundColor: '#132622',
                            borderColor: 'rgba(207,185,126,0.45)',
                            borderRadius: '10px',
                            color: '#F4EFE0',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Energy Cost ({result.units_kwh} kWh × {currency}{result.rate})</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{currency}{result.energy_cost.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Additional Charges</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{currency}{result.additional_charges.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Tax ({result.tax_percentage}%)</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{currency}{result.tax_amount.toFixed(2)}</span>
                  </div>
                </div>

                <p className="rounded-xl bg-slate-100 p-3 text-[11px] text-slate-600 dark:bg-navy-950 dark:text-slate-400">
                  {result.disclaimer}
                </p>
              </div>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center text-center">
                <Calculator className="mb-3 h-10 w-10 text-slate-400" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Enter your usage and click Calculate to view an itemized bill estimate.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Calculation History */}
      <div className="saas-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
          <History className="h-4 w-4 text-emerald-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Saved Bill Estimates
          </h3>
        </div>
        {history.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No bill estimates saved yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-navy-950/80 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Label</th>
                  <th className="px-5 py-3 font-semibold">Units</th>
                  <th className="px-5 py-3 font-semibold">Rate</th>
                  <th className="px-5 py-3 font-semibold">Additional</th>
                  <th className="px-5 py-3 font-semibold">Tax</th>
                  <th className="px-5 py-3 font-semibold">Total Estimate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{item.label}</td>
                    <td className="px-5 py-3 font-mono">{item.units_kwh} kWh</td>
                    <td className="px-5 py-3 font-mono">{currency}{item.rate}</td>
                    <td className="px-5 py-3 font-mono">{currency}{item.additional_charges}</td>
                    <td className="px-5 py-3 font-mono">{item.tax_percentage}%</td>
                    <td className="px-5 py-3 font-mono font-bold text-emerald-500">
                      {currency}{item.total_estimated_bill.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
