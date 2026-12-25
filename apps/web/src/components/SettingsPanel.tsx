import { useEffect, useState } from 'react';
import { Check, Download, LogOut, Palette } from 'lucide-react';
import { ACCENTS, LANGUAGES, readableTextOn, type Language } from '@ashossend/shared';
import { api } from '../lib/api';
import { useApp } from '../store';
import { useI18n } from '../i18n';
import { SpiderLogo } from './SpiderLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const APK_URL =
  (import.meta.env.VITE_APK_URL as string | undefined) ??
  'https://github.com/ashos/ASHOSSEND-APP/releases/latest/download/ashossend.apk';

export function SettingsPanel() {
  const { t, setLang: setContextLang } = useI18n();
  const user = useApp((s) => s.user);
  const setUser = useApp((s) => s.setUser);
  const accent = useApp((s) => s.accent);
  const setAccent = useApp((s) => s.setAccent);
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  const logout = useApp((s) => s.logout);
  const notificationsEnabled = useApp((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useApp((s) => s.setNotificationsEnabled);

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor ?? '#D1495B');
  const [lang, setLang] = useState<Language>(user?.language ?? 'ar');
  const [saved, setSaved] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!user) return null;

  async function toggleNotifications() {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setNotificationsEnabled(false);
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationsEnabled(permission === 'granted');
  }

  async function save() {
    try {
      const { user: updated } = await api.patchMe({ displayName, bio, avatarColor, language: lang, accent });
      setUser(updated);
      setContextLang(updated.language);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto h-full w-full max-w-xl overflow-y-auto px-5 py-8">
      <div className="flex items-center gap-3">
        <SpiderLogo size={44} web={false} className="text-accent" />
        <div>
          <h2 className="text-xl font-extrabold text-accent">{t('settings.title')}</h2>
          <p className="text-xs text-muted">{t('app.tagline')}</p>
        </div>
      </div>

      <section className="mt-7 rounded-2xl border border-line bg-surface-2 p-5">
        <h3 className="mb-4 font-bold text-accent">{t('settings.profile')}</h3>
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted">{t('settings.displayName')}</span>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl bg-surface-3 px-4 py-3 text-sm outline-none focus:ring-1 focus:ring-accent"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted">{t('settings.bio')}</span>
            <input
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl bg-surface-3 px-4 py-3 text-sm outline-none focus:ring-1 focus:ring-accent"
            />
          </label>
          <div>
            <span className="mb-2 block text-sm text-muted">{t('settings.accent')}</span>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={t(item.labelKey as Parameters<typeof t>[0])}
                  onClick={() => setAccent(item.value)}
                  className="grid h-9 w-9 place-items-center rounded-full transition hover:scale-110"
                  style={{ background: item.value, color: readableTextOn(item.value) }}
                >
                  {accent.toLowerCase() === item.value.toLowerCase() && <Check size={16} />}
                </button>
              ))}
              <label
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border-2 border-dashed border-line text-muted"
                title={t('settings.customColor')}
              >
                <Palette size={15} />
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-2 p-5">
          <h3 className="mb-3 font-bold text-accent">{t('settings.language')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLang(item.code);
                  setContextLang(item.code);
                }}
                className={`rounded-xl px-3 py-2 text-sm font-bold transition ${
                  lang === item.code ? 'bg-accent text-on-accent' : 'bg-surface-3 text-muted hover:text-ink'
                }`}
              >
                {item.native}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-2 p-5">
          <h3 className="mb-3 font-bold text-accent">{t('settings.theme')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {(['light', 'dark'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTheme(item)}
                className={`rounded-xl px-3 py-2 text-sm font-bold transition ${
                  theme === item ? 'bg-accent text-on-accent' : 'bg-surface-3 text-muted hover:text-ink'
                }`}
              >
                {item === 'light' ? t('settings.themeLight') : t('settings.themeDark')}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-surface-2 p-5">
        <h3 className="mb-3 font-bold text-accent">{t('settings.notifications')}</h3>
        <p className="mb-3 text-sm text-muted">{t('settings.notificationsHint')}</p>
        <button
          type="button"
          onClick={toggleNotifications}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            notificationsEnabled ? 'bg-accent text-on-accent' : 'bg-surface-3 text-muted'
          }`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${notificationsEnabled ? 'bg-white' : 'bg-muted'}`} />
          {notificationsEnabled ? t('settings.notificationsOn') : t('settings.notificationsOff')}
        </button>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-surface-2 p-5">
        <h3 className="mb-3 font-bold text-accent">APK / PWA</h3>
        <div className="flex flex-wrap gap-2">
          <a
            href={APK_URL}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent transition hover:bg-accent-strong"
          >
            <Download size={16} /> APK
          </a>
          {installEvent && (
            <button
              type="button"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice;
                setInstallEvent(null);
              }}
              className="rounded-xl bg-surface-3 px-4 py-2.5 text-sm font-bold text-ink transition hover:text-accent"
            >
              {t('chats.new')} (PWA)
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted" dir="ltr">Free sideload · GitHub Releases</p>
      </section>

      <div className="mt-7 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={save}
          className="rounded-xl bg-accent px-6 py-3 font-bold text-on-accent shadow-soft transition hover:bg-accent-strong"
        >
          {saved ? t('settings.saved') : t('settings.save')}
        </button>
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-2 rounded-xl bg-surface-3 px-5 py-3 font-bold text-muted transition hover:text-accent"
        >
          <LogOut size={16} /> {t('nav.logout')}
        </button>
      </div>
    </div>
  );
}
