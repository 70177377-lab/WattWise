import { useEffect, useState } from 'react';
import { Database, DollarSign, Moon, Palette, Save, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { energyAPI, extractErrorMessage, profileAPI } from '../services/api';

export default function SettingsPage() {
  const { settings, updateLocalSettings } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await profileAPI.updateSettings({
        theme: form.theme,
        currency: form.currency,
        electricity_rate: Number(form.electricity_rate),
        fixed_charge: Number(form.fixed_charge),
        tax_percentage: Number(form.tax_percentage),
        monthly_kwh_limit: Number(form.monthly_kwh_limit),
        high_usage_alerts: Boolean(form.high_usage_alerts),
        weekly_digest: Boolean(form.weekly_digest),
        tariff_slabs_json: form.tariff_slabs_json || '',
      });
      updateLocalSettings(res.data);
      showToast('Settings saved successfully.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadDemo = async () => {
    try {
      await energyAPI.loadDemo();
      window.dispatchEvent(new Event('wattwise-data-updated'));
      showToast('Sample 30-day demo dataset loaded.', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load demo dataset.'), 'error');
    }
  };

  const handleClearDemo = async () => {
    try {
      await energyAPI.clearDemo();
      window.dispatchEvent(new Event('wattwise-data-updated'));
      showToast('Saved demo records cleared.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to clear demo records.'), 'error');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Appearance */}
      <div className="saas-card p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-emerald-500" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Interface Theme
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setForm({ ...form, theme: 'dark' })}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
              form.theme === 'dark'
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <Moon className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-white">Obsidian &amp; Glowing Amber</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Matte charcoal surfaces with warm amber highlights</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setForm({ ...form, theme: 'light' })}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
              form.theme === 'light'
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <Sun className="h-5 w-5 text-amber-400" />
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-white">Alabaster &amp; Amber Light</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Crisp neutral white and warm gold theme</p>
            </div>
          </button>
        </div>
      </div>

      {/* Configurable Tariff Rates */}
      <div className="saas-card p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <DollarSign className="h-5 w-5 text-cyan-400" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Configurable Utility Tariff & Limits
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust default electricity rates used across Bill Calculator, Dashboard estimates, and Appliance costs
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Currency Symbol
            </label>
            <input
              type="text"
              maxLength={5}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="saas-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Rate per kWh
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              value={form.electricity_rate}
              onChange={(e) => setForm({ ...form, electricity_rate: e.target.value })}
              className="saas-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Fixed Charge
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.fixed_charge}
              onChange={(e) => setForm({ ...form, fixed_charge: e.target.value })}
              className="saas-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tax (%)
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
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Monthly Target (kWh)
            </label>
            <input
              type="number"
              min="10"
              value={form.monthly_kwh_limit}
              onChange={(e) => setForm({ ...form, monthly_kwh_limit: e.target.value })}
              className="saas-input"
            />
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Optional Tiered Tariff Slabs (JSON — leave blank to use flat rate above)
            </label>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  tariff_slabs_json: JSON.stringify([
                    { up_to_kwh: 200, rate: 0.12 },
                    { up_to_kwh: 500, rate: 0.16 },
                    { up_to_kwh: null, rate: 0.22 },
                  ]),
                })
              }
              className="text-xs font-semibold text-emerald-500 hover:text-emerald-400"
            >
              Insert Example Slabs
            </button>
          </div>
          <input
            type="text"
            value={form.tariff_slabs_json || ''}
            onChange={(e) => setForm({ ...form, tariff_slabs_json: e.target.value })}
            placeholder='[{"up_to_kwh": 200, "rate": 0.12}, {"up_to_kwh": null, "rate": 0.18}]'
            className="saas-input font-mono text-xs"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-6">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(form.high_usage_alerts)}
              onChange={(e) => setForm({ ...form, high_usage_alerts: e.target.checked })}
              className="h-4 w-4 rounded accent-emerald-500"
            />
            Trigger notification when daily usage exceeds target by 25%
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(form.weekly_digest)}
              onChange={(e) => setForm({ ...form, weekly_digest: e.target.checked })}
              className="h-4 w-4 rounded accent-emerald-500"
            />
            Enable weekly efficiency summary insights
          </label>
        </div>

        <div className="mt-6">
          <button type="submit" disabled={saving} className="saas-btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving Settings...' : 'Save Settings'}
          </button>
        </div>
      </div>

      {/* Demo Data Controls */}
      <div className="saas-card p-6">
        <div className="mb-3 flex items-center gap-2.5">
          <Database className="h-5 w-5 text-amber-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Demo Baseline Management
          </h2>
        </div>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          You can explicitly load or clear saved demo consumption records without affecting your real meter logs.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleLoadDemo} className="saas-btn-secondary text-xs">
            Load Sample Demo Data
          </button>
          <button
            type="button"
            onClick={handleClearDemo}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Saved Demo Data
          </button>
        </div>
      </div>
    </form>
  );
}
