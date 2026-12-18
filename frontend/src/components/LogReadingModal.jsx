import { useState } from 'react';
import { X, Zap } from 'lucide-react';
import { energyAPI, extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';

export default function LogReadingModal({ isOpen, onClose, onSaved }) {
  const { showToast } = useToast();
  const todayStr = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    date: todayStr,
    kwh_consumed: '',
    peak_kwh: '',
    off_peak_kwh: '',
    source: 'Smart Meter / Manual',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const total = parseFloat(form.kwh_consumed);
    if (Number.isNaN(total) || total <= 0) {
      setError('Please enter a valid positive kWh value.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date: form.date,
        kwh_consumed: total,
        peak_kwh: form.peak_kwh !== '' ? parseFloat(form.peak_kwh) : null,
        off_peak_kwh: form.off_peak_kwh !== '' ? parseFloat(form.off_peak_kwh) : null,
        source: form.source,
        notes: form.notes,
      };
      await energyAPI.addConsumption(payload);
      showToast('Electricity reading saved to your account.', 'success');
      setForm({
        date: todayStr,
        kwh_consumed: '',
        peak_kwh: '',
        off_peak_kwh: '',
        source: 'Smart Meter / Manual',
        notes: '',
      });
      onSaved?.();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save consumption reading.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="saas-card w-full max-w-md p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Log Electricity Reading
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Record daily meter or bill consumption (kWh)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-navy-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Total Usage (kWh) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                placeholder="e.g. 18.5"
                value={form.kwh_consumed}
                onChange={(e) => setForm({ ...form, kwh_consumed: e.target.value })}
                className="saas-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Peak Hours (optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Auto 40%"
                value={form.peak_kwh}
                onChange={(e) => setForm({ ...form, peak_kwh: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Off-Peak (optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Auto 60%"
                value={form.off_peak_kwh}
                onChange={(e) => setForm({ ...form, off_peak_kwh: e.target.value })}
                className="saas-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Notes (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Heavy AC usage during afternoon"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="saas-input"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="saas-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="saas-btn-primary">
              {submitting ? 'Saving...' : 'Save Reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
