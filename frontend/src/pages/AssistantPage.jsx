import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, Send, Sparkles, Trash2, User } from 'lucide-react';
import { aiAPI, extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';

const QUICK_PROMPTS = [
  'Analyze my current electricity consumption and point out patterns.',
  'Which of my appliances consume the most electricity and how can I optimize them?',
  'Give me a 3-step plan to cut my monthly electricity bill by 20%.',
  'Explain peak vs off-peak electricity usage and what I should shift.',
];

export default function AssistantPage() {
  const { showToast } = useToast();
  const [messages, setMessages] = useState([]);
  const [openaiConfigured, setOpenaiConfigured] = useState(true);
  const [modelName, setModelName] = useState('gpt-4.1-mini');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [apiError, setApiError] = useState('');
  const endRef = useRef(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await aiAPI.history();
      setMessages(res.data.messages || []);
      setOpenaiConfigured(Boolean(res.data.openai_configured));
      setModelName(res.data.model || 'gpt-4.1-mini');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load AI chat history.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;

    setApiError('');
    setInput('');
    const optimisticUser = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const res = await aiAPI.chat(trimmed);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.data.user_message,
        res.data.assistant_message,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      const msg = extractErrorMessage(err, 'AI request failed.');
      setApiError(msg);
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await aiAPI.clearHistory();
      setMessages([]);
      showToast('Conversation cleared.', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not clear history.'), 'error');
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
              WattWise AI Energy Assistant
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Powered by OpenAI ({modelName}) via secure backend proxy • Context-aware
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              openaiConfigured
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${openaiConfigured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {openaiConfigured ? 'OpenAI Connected' : 'API Key Required in backend/.env'}
          </span>

          {messages.length > 0 && (
            <button onClick={handleClear} className="saas-btn-secondary py-1.5 text-xs">
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {!openaiConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <strong>Backend OpenAI Key Missing:</strong> Add your real key to{' '}
            <code className="rounded bg-navy-950 px-1.5 py-0.5 font-mono">backend/.env</code> as{' '}
            <code className="rounded bg-navy-950 px-1.5 py-0.5 font-mono">OPENAI_API_KEY=...</code> and restart the FastAPI server. Keys are never stored or exposed in the browser.
          </div>
        </div>
      )}

      {apiError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Chat Viewport */}
      <div className="saas-card flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <p className="text-center text-sm text-slate-400">Loading conversation...</p>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Ask anything about your electricity usage
              </h3>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                WattWise AI automatically reads your logged consumption, appliance wattage profiles, and utility tariff to provide tailored advice.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-500/40 hover:bg-emerald-500/5 dark:border-slate-800 dark:bg-navy-950/70 dark:text-slate-300 dark:hover:border-emerald-500/40"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-2xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-medium'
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
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm text-slate-400 dark:border-slate-800 dark:bg-navy-950/80">
                Analyzing your energy profile...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-3 border-t border-slate-200/80 p-4 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask WattWise AI how to reduce your monthly bill..."
            className="saas-input flex-1"
            disabled={sending}
          />
          <button type="submit" disabled={sending || !input.trim()} className="saas-btn-primary px-5">
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
