import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Cpu, ShieldCheck, Sparkles, TrendingDown, Zap } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractErrorMessage } from '../services/api';

export default function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    household_size: 3,
    home_size_sqft: 1400,
    location: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
        showToast('Welcome back to WattWise!', 'success');
      } else {
        await register({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          household_size: Number(form.household_size) || 3,
          home_size_sqft: Number(form.home_size_sqft) || 1400,
          location: form.location,
        });
        showToast('Account created! Welcome to WattWise.', 'success');
      }
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Authentication failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await login({ email: 'demo@wattwise.ai', password: 'Demo@1234' });
      showToast('Signed into Demo Account (Sample Data Active).', 'info');
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not access demo account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-navy-950 text-[#F4EFE0] lg:grid-cols-2">
      {/* Left Hero Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#355E58]/50 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-950 p-10 lg:flex">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[#CFB97E]/15 blur-3xl" />
        <div className="pointer-events-none absolute bottom-10 right-10 h-80 w-80 rounded-full bg-[#355E58]/25 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#B89D47] to-[#355E58] text-[#FFFDF7] shadow-glow">
            <Zap className="h-6 w-6" />
          </div>
          <div>
            <span className="font-display text-2xl font-bold tracking-tight text-[#F4EFE0]">
              Watt<span className="text-[#CFB97E]">Wise</span>
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8ABBB2]">
              AI Energy Intelligence
            </p>
          </div>
        </div>

        <div className="relative max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#CFB97E]/35 bg-[#CFB97E]/10 px-3.5 py-1.5 text-xs font-semibold text-[#CFB97E]">
            <Sparkles className="h-3.5 w-3.5" />
            Smart Electricity Monitoring & AI Advisor
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-[#F4EFE0]">
            Take control of your electricity usage and cut monthly bills.
          </h1>
          <p className="text-base leading-relaxed text-[#B9C9C4]">
            Track daily kWh consumption, model appliance loads, forecast monthly utility bills, and get tailored energy-saving strategies powered by OpenAI.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            {[
              { icon: TrendingDown, title: 'Bill Forecasting', desc: 'Configurable tariffs & tax modeling' },
              { icon: Bot, title: 'OpenAI Advisor', desc: 'Personalized usage & savings chat' },
              { icon: Cpu, title: 'Appliance Audit', desc: 'Exact kWh breakdown per device' },
              { icon: ShieldCheck, title: 'Private & Secure', desc: 'Backend-isolated AI & hashed auth' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#355E58]/60 bg-[#132622]/85 p-4 backdrop-blur-sm"
                >
                  <Icon className="mb-2 h-5 w-5 text-[#CFB97E]" />
                  <h3 className="text-sm font-bold text-[#F4EFE0]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#9DB5AE]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          WattWise SaaS Platform • Real-data analytics with transparent estimation models
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white">
              <Zap className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold text-white">
              Watt<span className="text-emerald-400">Wise</span>
            </span>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-navy-900/90 p-7 shadow-card">
            <div className="mb-6 flex rounded-xl bg-navy-950 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'login'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'register'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Alex Mercer"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="saas-input"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="saas-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="saas-input"
                />
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Household Size
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={form.household_size}
                      onChange={(e) => setForm({ ...form, household_size: e.target.value })}
                      className="saas-input"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Home Area (sq ft)
                    </label>
                    <input
                      type="number"
                      min="100"
                      value={form.home_size_sqft}
                      onChange={(e) => setForm({ ...form, home_size_sqft: e.target.value })}
                      className="saas-input"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="saas-btn-primary w-full py-3"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to Dashboard'
                  : 'Create Free Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-800" />
              <span className="text-[11px] uppercase tracking-wider text-slate-500">or</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              Launch Instant Demo Account
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Demo credentials: <span className="font-mono text-slate-400">demo@wattwise.ai</span> /{' '}
              <span className="font-mono text-slate-400">Demo@1234</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
