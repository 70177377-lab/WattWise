import { useCallback, useEffect, useState } from 'react';
import { Cpu, Edit3, Info, Plus, Power, Trash2, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { applianceAPI, extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import EmptyState from '../components/EmptyState';

const APPLIANCE_PRESETS = [
  { label: 'Air Conditioner', wattage: 1500, daily_hours: 6 },
  { label: 'Refrigerator', wattage: 180, daily_hours: 24 },
  { label: 'Fan', wattage: 70, daily_hours: 8 },
  { label: 'Television', wattage: 140, daily_hours: 4 },
  { label: 'Washing Machine', wattage: 500, daily_hours: 1 },
  { label: 'Lights', wattage: 12, daily_hours: 6 },
  { label: 'Water Pump', wattage: 750, daily_hours: 1 },
  { label: 'Other Appliance', wattage: 300, daily_hours: 2 },
];

const CHART_COLORS = ['#CFB97E', '#B89D47', '#355E58', '#5D948B', '#8ABBB2', '#D8C58E', '#7B6528'];

export default function AppliancesPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ appliances: [], summary: {}, category_breakdown: [] });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    category: 'Air Conditioner',
    wattage: '1500',
    quantity: '1',
    daily_hours: '6',
    is_active: true,
  });

  const loadAppliances = useCallback(async () => {
    setLoading(true);
    try {
      const res = await applianceAPI.list();
      setData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load appliances.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAppliances();
  }, [loadAppliances]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      name: '',
      category: 'Air Conditioner',
      wattage: '1500',
      quantity: '1',
      daily_hours: '6',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      wattage: String(item.wattage),
      quantity: String(item.quantity),
      daily_hours: String(item.daily_hours),
      is_active: item.is_active,
    });
    setModalOpen(true);
  };

  const handleCategoryChange = (category) => {
    const preset = APPLIANCE_PRESETS.find((p) => p.label === category);
    setForm((prev) => ({
      ...prev,
      category,
      wattage: !editingId && preset ? String(preset.wattage) : prev.wattage,
      daily_hours: !editingId && preset ? String(preset.daily_hours) : prev.daily_hours,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name.trim() || form.category,
      category: form.category,
      wattage: Number(form.wattage),
      quantity: Number(form.quantity),
      daily_hours: Number(form.daily_hours),
      is_active: form.is_active,
    };

    try {
      if (editingId) {
        await applianceAPI.update(editingId, payload);
        showToast('Appliance updated.', 'success');
      } else {
        await applianceAPI.create(payload);
        showToast('Appliance added to monitoring.', 'success');
      }
      setModalOpen(false);
      loadAppliances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not save appliance.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item) => {
    try {
      await applianceAPI.update(item.id, { is_active: !item.is_active });
      showToast(`${item.name} ${!item.is_active ? 'enabled' : 'paused'}.`, 'info');
      loadAppliances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not update appliance status.'), 'error');
    }
  };

  const handleDelete = async (item) => {
    try {
      await applianceAPI.remove(item.id);
      showToast(`Removed ${item.name}.`, 'success');
      loadAppliances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete appliance.'), 'error');
    }
  };

  const previewDailyKwh =
    ((Number(form.wattage) || 0) * (Number(form.quantity) || 0) * (Number(form.daily_hours) || 0)) / 1000;

  const { appliances = [], summary = {}, category_breakdown = [] } = data;
  const currency = summary.currency || '$';

  return (
    <div className="space-y-6">
      {/* Honest estimation banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500 sm:mt-0" />
        <p>
          <strong>Formula-Based Monitoring:</strong> Consumption is estimated via{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-emerald-600 dark:bg-navy-950 dark:text-emerald-400">
            Energy (kWh) = (Wattage × Quantity × Hours) / 1000
          </code>
          . No live IoT smart-plug hardware telemetry is connected.
        </p>
      </div>

      {/* Top Summary & Add CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="saas-card p-4">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              Active Appliances
            </p>
            <p className="mt-1 tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
              {summary.active_count || 0} <span className="text-xs font-normal text-slate-400">/ {summary.count || 0}</span>
            </p>
          </div>
          <div className="saas-card p-4">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              Est. Daily Load
            </p>
            <p className="mt-1 tabular-nums text-2xl font-extrabold text-emerald-500">
              {summary.total_daily_kwh || 0} <span className="text-xs font-normal text-slate-400">kWh/day</span>
            </p>
          </div>
          <div className="saas-card p-4">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              Est. Monthly Appliance Cost
            </p>
            <p className="mt-1 tabular-nums text-2xl font-extrabold text-cyan-400">
              {currency}{Number(summary.total_monthly_cost || 0).toFixed(2)}
              <span className="text-xs font-normal text-slate-400"> ({summary.total_monthly_kwh || 0} kWh)</span>
            </p>
          </div>
        </div>

        <button onClick={openCreateModal} className="saas-btn-primary shrink-0 self-start sm:self-center">
          <Plus className="h-4 w-4" />
          Add Appliance
        </button>
      </div>

      {loading ? (
        <div className="saas-card p-8 text-center text-sm text-slate-400">Loading appliances...</div>
      ) : appliances.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="No appliances tracked yet"
          description="Add your Air Conditioner, Refrigerator, Fans, Lights, or Water Pump to calculate kWh consumption and discover high-load devices."
          actionLabel="Add Your First Appliance"
          onAction={openCreateModal}
        />
      ) : (
        <>
          {/* Appliance Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="saas-card p-5 sm:p-6">
              <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
                Monthly Consumption by Appliance (kWh)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={appliances.slice(0, 8)} margin={{ top: 5, right: 10, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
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
                    <Bar dataKey="monthly_kwh" name="Monthly kWh" fill="#B89D47" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card p-5 sm:p-6">
              <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
                Category Share Breakdown
              </h3>
              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={category_breakdown}
                        dataKey="monthly_kwh"
                        nameKey="category"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                      >
                        {category_breakdown.map((entry, idx) => (
                          <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => `${v} kWh/mo`}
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
                <div className="space-y-2">
                  {category_breakdown.map((cat, idx) => (
                    <div key={cat.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-200">{cat.category}</span>
                      </div>
                      <span className="font-mono text-slate-500 dark:text-slate-400">{cat.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Appliance Cards Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {appliances.map((item) => (
              <div
                key={item.id}
                className={`saas-card p-5 transition ${!item.is_active ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-500">
                        {item.category}
                      </span>
                      {item.is_demo && (
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-500">
                          Demo
                        </span>
                      )}
                    </div>
                    <h4 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.wattage} W × {item.quantity} unit(s) • {item.daily_hours} hrs/day
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleToggleActive(item)}
                      className={`rounded-lg p-1.5 transition ${
                        item.is_active
                          ? 'text-emerald-500 hover:bg-emerald-500/10'
                          : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-navy-800'
                      }`}
                      title={item.is_active ? 'Pause appliance' : 'Activate appliance'}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openEditModal(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800 dark:hover:text-white"
                      title="Edit appliance"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
                      title="Delete appliance"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-navy-950/70">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Daily</p>
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {item.daily_kwh} kWh
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Monthly</p>
                    <p className="font-mono text-sm font-bold text-emerald-500">
                      {item.monthly_kwh} kWh
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">Est. Cost</p>
                    <p className="font-mono text-sm font-bold text-cyan-400">
                      {currency}{item.estimated_monthly_cost.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="saas-card w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Appliance' : 'Add Appliance'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Appliance Type
                </label>
                <select
                  value={form.category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="saas-input"
                >
                  {APPLIANCE_PRESETS.map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Custom Name
                </label>
                <input
                  type="text"
                  required
                  placeholder={`e.g. Bedroom ${form.category}`}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="saas-input"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Wattage (W)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.wattage}
                    onChange={(e) => setForm({ ...form, wattage: e.target.value })}
                    className="saas-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="saas-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Hrs / Day
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.1"
                    required
                    value={form.daily_hours}
                    onChange={(e) => setForm({ ...form, daily_hours: e.target.value })}
                    className="saas-input"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-400">
                Estimated Energy: <strong>{previewDailyKwh.toFixed(2)} kWh/day</strong> (~
                {(previewDailyKwh * 30).toFixed(1)} kWh/month)
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="saas-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="saas-btn-primary">
                  {saving ? 'Saving...' : editingId ? 'Update Appliance' : 'Add Appliance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
