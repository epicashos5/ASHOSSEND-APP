import { useState, type FormEvent } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { LANGUAGES, type Language } from '@ashossend/shared';
import { api } from '../lib/api';
import { useApp } from '../store';
import { useI18n } from '../i18n';
import { SpiderLogo } from './SpiderLogo';

export function AuthScreen() {
  const { t, lang, setLang } = useI18n();
  const setAuth = useApp((s) => s.setAuth);
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result =
        mode === 'login'
          ? await api.login(username, password)
          : await api.register({ username, password, displayName: displayName || undefined, language: lang });
      setAuth(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-surface">
      <section className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-accent p-12 text-on-accent md:flex">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src="/brand/ashossend-legend-logo.png"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-accent/30" />
        </div>
        <div className="relative z-10 flex items-center gap-3">
          <SpiderLogo size={42} web={false} />
          <span className="font-latin text-lg font-bold tracking-wide">ASHOSSEND</span>
        </div>
        <div className="relative z-10 max-w-md">
          <h1 className="text-5xl font-extrabold leading-tight">{t('app.name')}</h1>
          <p className="mt-4 text-lg opacity-90">{t('app.tagline')}</p>
          <div className="mt-10 flex items-center gap-2 text-sm opacity-80">
            <span className="h-px w-10 bg-current" />
            <span className="font-latin">🕸️</span>
          </div>
        </div>
        <p className="relative z-10 text-xs opacity-70">© ASHOSSEND</p>
      </section>

      <section className="relative flex w-full flex-col items-center justify-center px-6 py-10 md:w-1/2">
        <div className="absolute top-5 flex w-full max-w-md items-center justify-between">
          <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1 soft-ring">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code as Language)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                  lang === item.code ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink'
                }`}
                title={item.native}
              >
                {item.code.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="grid h-9 w-9 place-items-center rounded-full bg-surface-2 text-muted soft-ring transition hover:text-accent"
            aria-label="theme"
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>

        <div className="w-full max-w-sm float-in">
          <div className="mb-8 flex flex-col items-center md:items-start">
            <img
              src="/brand/ashossend-legend-logo.png"
              alt="ASHOSSEND"
              className="h-[76px] w-[76px] rounded-2xl object-cover shadow-soft soft-ring"
            />
            <h2 className="mt-3 text-3xl font-extrabold text-accent">{t('auth.welcome')}</h2>
            <p className="mt-1 text-sm text-muted">{t('auth.subtitle')}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">{t('auth.username')}</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
                className="w-full rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm outline-none transition focus:border-accent"
                placeholder="asho"
              />
              {mode === 'register' && <span className="mt-1 block text-xs text-muted">{t('auth.usernameHint')}</span>}
            </label>

            {mode === 'register' && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">{t('auth.displayName')}</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm outline-none transition focus:border-accent"
                  placeholder="أشو"
                />
              </label>
            )}

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">{t('auth.password')}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                className="w-full rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm outline-none transition focus:border-accent"
                placeholder="••••••••"
              />
            </label>

            {error && <p className="rounded-xl bg-accent-softer px-3 py-2 text-sm text-accent-strong">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 font-bold text-on-accent shadow-soft transition hover:bg-accent-strong disabled:opacity-60"
            >
              {busy ? t('common.loading') : mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
              <ArrowRight size={17} className={lang === 'ar' ? 'rotate-180' : ''} />
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="mt-5 w-full text-center text-sm text-accent hover:underline"
          >
            {mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')}
          </button>
        </div>
      </section>
    </div>
  );
}
