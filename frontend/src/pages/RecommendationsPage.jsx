import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lightbulb, Sparkles, XCircle } from 'lucide-react';
import { aiAPI, extractErrorMessage, recommendationAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import EmptyState from '../components/EmptyState';

export default function RecommendationsPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await recommendationAPI.list();
      setItems(res.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load recommendations.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleStatusChange = async (id, status) => {
    try {
      await recommendationAPI.updateStatus(id, status);
      showToast(`Recommendation marked as ${status}.`, 'success');
      loadRecommendations();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update status.'), 'error');
    }
  };

  const handleGenerateAI = async () => {
    setGenerating(true);
    try {
      await aiAPI.generateRecommendations();
      showToast('Generated 3 new AI-personalized recommendations!', 'success');
      loadRecommendations();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not generate AI recommendations.'), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const filtered = items.filter((item) => (filter === 'all' ? true : item.status === filter));
  const currency = settings.currency || '$';

  const appliedKwh = items
    .filter((i) => i.status === 'applied')
    .reduce((sum, i) => sum + i.estimated_kwh_savings, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Personalized Saving Recommendations
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Applied actions save an estimated <strong>{appliedKwh.toFixed(1)} kWh/month</strong> ({currency}
            {(appliedKwh * (settings.electricity_rate || 0.16)).toFixed(2)}/mo)
          </p>
        </div>

        <button onClick={handleGenerateAI} disabled={generating} className="saas-btn-primary">
          <Sparkles className="h-4 w-4" />
          {generating ? 'Analyzing with OpenAI...' : 'Generate AI Recommendations'}
        </button>
      </div>

      {/* Filters */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-navy-900">
        {['all', 'pending', 'applied', 'dismissed'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
              filter === tab
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="saas-card p-8 text-center text-sm text-slate-400">Loading recommendations...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No recommendations in this view"
          description="Try switching filter tabs or generate fresh personalized energy-saving recommendations using OpenAI."
          actionLabel="Generate AI Recommendations"
          onAction={handleGenerateAI}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((rec) => (
            <div key={rec.id} className="saas-card-hover flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-500">
                      {rec.category}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        rec.priority === 'high'
                          ? 'bg-rose-500/15 text-rose-400'
                          : rec.priority === 'medium'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-cyan-500/15 text-cyan-400'
                      }`}
                    >
                      {rec.priority} priority
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">{rec.source}</span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  {rec.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {rec.description}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-4 dark:border-slate-800">
                <div className="text-xs">
                  <span className="text-slate-400">Est. Savings: </span>
                  <span className="font-mono font-bold text-emerald-500">
                    {rec.estimated_kwh_savings} kWh/mo ({currency}{rec.estimated_cost_savings.toFixed(2)})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {rec.status !== 'applied' && (
                    <button
                      onClick={() => handleStatusChange(rec.id, 'applied')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-500 hover:bg-emerald-500 hover:text-slate-950"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Apply
                    </button>
                  )}
                  {rec.status !== 'dismissed' && (
                    <button
                      onClick={() => handleStatusChange(rec.id, 'dismissed')}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-400 dark:bg-navy-800 dark:text-slate-400"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
