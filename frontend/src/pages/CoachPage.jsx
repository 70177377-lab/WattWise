import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Globe, Info, Send, Sparkles, Trash2, User } from 'lucide-react';
import { extractErrorMessage, intelligenceAPI } from '../services/api';
import { useToast } from '../hooks/useToast';

const COACH_PROMPTS = [
  { label: 'How can I save 20%?', lang: 'en' },
  { label: 'Explain my monthly bill & top appliances', lang: 'en' },
  { label: 'Mera monthly bill aur top appliances samjhao', lang: 'roman_ur' },
  { label: 'اس ماہ بجلی کا بل کیسے کم کروں؟', lang: 'ur' },
];

export default function CoachPage() {
  const { showToast } = useToast();
  const [messages, setMessages] = useState([]);
  const [contextSummary, setContextSummary] = useState(null);
  const [openaiConfigured, setOpenaiConfigured] = useState(false);
  const [modelName, setModelName] = useState('gpt-4.1-mini');
  const [language, setLanguage] = useState('auto');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const endRef = useRef(null);

  const loadCoach = useCallback(async () => {
    setLoading(true);
    try {
      const res = await intelligenceAPI.getCoachHistory();
      setMessages(res.data.messages || []);
      setContextSummary(res.data.context_summary || null);
      setOpenaiConfigured(Boolean(res.data.openai_configured));
      setModelName(res.data.model || 'gpt-4.1-mini');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load WattWise AI Energy Coach.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCoach();
  }, [loadCoach]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const isUrduScript = (text) => /[\u0600-\u06FF]/.test(text || '');

  const sendCoachMessage = async (textOverride, langOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setInput('');
    setNotice('');
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, role: 'user', content: text, created_at: new Date().toISOString() },
    ]);
    setSending(true);

    try {
      const res = await intelligenceAPI.coachChat(text, langOverride || language);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        res.data.user_message,
        {
          ...res.data.assistant_message,
          direction: res.data.direction,
          response_source: res.data.response_source,
        },
      ]);
      if (res.data.notice) setNotice(res.data.notice);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      showToast(extractErrorMessage(err, 'Coach request failed.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await intelligenceAPI.clearCoachHistory();
      setMessages([]);
      setNotice('');
      showToast('Coach conversation cleared.', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to clear history.'), 'error');
    }
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col gap-4">
      {/* Header */}
      <div className="saas-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-glow">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              WattWise AI Energy Coach
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multilingual Coach (English • اردو RTL • Roman Urdu) • Grounded in live dashboard stats ({modelName})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950">
            <Globe className="h-3.5 w-3.5 text-emerald-500" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent font-medium text-slate-700 outline-none dark:text-slate-200"
              aria-label="Response language"
            >
              <option value="auto" className="dark:bg-navy-900">Auto Match Language</option>
              <option value="en" className="dark:bg-navy-900">English</option>
              <option value="ur" className="dark:bg-navy-900">اردو (Urdu RTL)</option>
              <option value="roman_ur" className="dark:bg-navy-900">Roman Urdu</option>
            </select>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              openaiConfigured ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${openaiConfigured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {openaiConfigured ? 'OpenAI Connected' : 'Fallback Mode (Add Key in backend/.env)'}
          </span>

          {messages.length > 0 && (
            <button onClick={handleClear} className="saas-btn-secondary py-1.5 text-xs">
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Grounded Context Strip */}
      {contextSummary && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="saas-card px-3.5 py-2.5 text-xs">
            <span className="text-slate-400">Monthly Usage: </span>
            <strong className="font-mono text-slate-900 dark:text-white">
              {contextSummary.dashboard_kpis?.monthly_usage_kwh} kWh
            </strong>
          </div>
          <div className="saas-card px-3.5 py-2.5 text-xs">
            <span className="text-slate-400">Next Month Est.: </span>
            <strong className="font-mono text-emerald-500">
              {contextSummary.currency}{contextSummary.bill_forecast?.predicted_bill}
            </strong>
          </div>
          <div className="saas-card px-3.5 py-2.5 text-xs">
            <span className="text-slate-400">Anomalies: </span>
            <strong className="text-amber-400">
              {contextSummary.anomalies?.detected ? `${contextSummary.anomalies.items.length} Flagged` : 'Clear'}
            </strong>
          </div>
          <div className="saas-card px-3.5 py-2.5 text-xs">
            <span className="text-slate-400">Data Source: </span>
            <strong className="text-cyan-400">
              {contextSummary.data_source === 'DEMO_DATA' ? 'Demo Baseline' : 'Real User Data'}
            </strong>
          </div>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
          <Info className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Chat Body */}
      <div className="saas-card flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <p className="text-center text-sm text-slate-400">Loading Energy Coach...</p>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Ask your Energy Coach in English, اردو, or Roman Urdu
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Every reply references your verified dashboard calculations, anomalies, predictions, and 7-day saving plan.
              </p>

              <div className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {COACH_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => sendCoachMessage(item.label, item.lang)}
                    dir={item.lang === 'ur' ? 'rtl' : 'ltr'}
                    className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-500/40 dark:border-slate-800 dark:bg-navy-950/70 dark:text-slate-200"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const rtl = msg.direction === 'rtl' || isUrduScript(msg.content);
              return (
                <div key={msg.id} className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    dir={rtl ? 'rtl' : 'ltr'}
                    className={`max-w-2xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 font-medium text-slate-950'
                        : 'border border-slate-200/80 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-navy-950/80 dark:text-slate-100'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-200">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}
          {sending && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Bot className="h-4 w-4 animate-pulse" />
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs text-slate-400 dark:border-slate-800 dark:bg-navy-950/80">
                Computing verified answer...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendCoachMessage();
          }}
          className="flex items-center gap-3 border-t border-slate-200/80 p-4 dark:border-slate-800"
        >
          <input
            type="text"
            dir={language === 'ur' ? 'rtl' : 'ltr'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask in English, Urdu (اردو), or Roman Urdu..."
            className="saas-input flex-1"
            disabled={sending}
          />
          <button type="submit" disabled={sending || !input.trim()} className="saas-btn-primary px-5">
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask Coach</span>
          </button>
        </form>
      </div>
    </div>
  );
}
