import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isLoggedIn, getStoredUser, getStoredTenant } from '../lib/auth';
import { api } from '../lib/api';
import AppHeader from '../components/layout/AppHeader';

const SUGGESTIONS = [
  'Total udhaar kitna baaki hai?',
  'Is hafte sales kitni hui?',
  'Kaun si cheezein stock mein kam hain?',
  'Last month sabse zyada kharcha kis category mein hua?',
];

export default function Ask() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const user = getStoredUser();
  const tenant = getStoredTenant();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!isLoggedIn()) navigate('/auth', { replace: true });
  }, [navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  async function send(question) {
    const q = (question ?? input).trim();
    if (!q || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const data = await api.post('/api/ask', { question: q });
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: data.answer, sources: data.sources || [], toolsUsed: data.toolsUsed || [] },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: err.message || t('ask.error', 'Something went wrong. Please try again.'), isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  if (!isLoggedIn()) return null;

  return (
    <div className="min-h-screen app-shell-bg">
      <div className="shell-content lg:pl-64">
        <AppHeader shopName={tenant?.shopName} userName={user?.name} />

        <main className="mx-auto max-w-3xl px-6 py-8">
          <h2 className="text-lg font-bold text-slate-800">{t('ask.title', 'Ask Saarthi')}</h2>
          <p className="mt-0.5 text-xs font-medium text-muted">
            {t('ask.subtitle', 'Ask about your sales, expenses, udhaar and stock in Hindi, Hinglish or English.')}
          </p>

          <div className="mt-4 panel-card p-4">
            {messages.length === 0 && (
              <div>
                <p className="text-sm text-muted">{t('ask.tryAsking', 'Try asking:')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-surface-600 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  <div
                    className={
                      m.role === 'user'
                        ? 'max-w-[85%] rounded-2xl bg-cta-gradient px-4 py-2 text-sm text-white'
                        : m.isError
                        ? 'max-w-[85%] rounded-2xl bg-danger/10 px-4 py-2 text-sm font-medium text-danger'
                        : 'max-w-[85%] rounded-2xl bg-surface-200 px-4 py-2 text-sm text-slate-800'
                    }
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>

                    {m.role === 'assistant' && !m.isError && m.toolsUsed?.length > 0 && (
                      <p className="mt-1 text-[11px] font-medium text-muted">
                        {t('ask.calculated', 'Numbers calculated by Saarthi from your records.')}
                      </p>
                    )}

                    {m.sources?.length > 0 && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-[11px] font-semibold text-primary">
                          {t('ask.sources', 'Records used')} ({m.sources.length})
                        </summary>
                        <ul className="mt-1 space-y-1">
                          {m.sources.map((s, j) => (
                            <li key={j} className="text-[11px] text-muted">
                              {s.text}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="h-8 w-24 animate-pulse rounded-2xl bg-surface-200" />
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="mt-3 flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder={t('ask.placeholder', 'Apna sawaal likhiye...')}
              className="flex-1 rounded-lg border border-surface-500 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-lg bg-cta-gradient px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              {t('ask.send', 'Ask')}
            </button>
          </form>
        </main>
      </div>
    </div>
  );
}
