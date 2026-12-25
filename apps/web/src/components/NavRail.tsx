import { LogOut, MessageCircle, Moon, Settings, Sun, Users } from 'lucide-react';
import { LANGUAGES } from '@ashossend/shared';
import { useApp } from '../store';
import { useI18n } from '../i18n';
import { Avatar } from './Avatar';
import { SpiderLogo } from './SpiderLogo';

export type View = 'chats' | 'contacts' | 'settings';

interface Props {
  view: View;
  onView: (view: View) => void;
}

export function NavRail({ view, onView }: Props) {
  const { t, lang, setLang } = useI18n();
  const user = useApp((s) => s.user);
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  const logout = useApp((s) => s.logout);

  const items: { id: View; label: string; icon: typeof MessageCircle }[] = [
    { id: 'chats', label: t('nav.chats'), icon: MessageCircle },
    { id: 'contacts', label: t('nav.contacts'), icon: Users },
    { id: 'settings', label: t('nav.settings'), icon: Settings },
  ];

  return (
    <nav className="flex h-full w-[68px] shrink-0 flex-col items-center border-e border-line bg-surface-2 py-5">
      <button type="button" onClick={() => onView('chats')} className="text-accent" title="ASHOSSEND">
        <SpiderLogo size={34} web={false} />
      </button>

      <div className="mt-8 flex flex-1 flex-col gap-2">
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onView(id)}
            title={label}
            className={`grid h-11 w-11 place-items-center rounded-xl transition ${
              view === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-3 hover:text-ink'
            }`}
          >
            <Icon size={20} strokeWidth={view === id ? 2.4 : 1.8} />
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          title={t('settings.language')}
          className="grid h-9 w-9 place-items-center rounded-lg text-xs font-bold text-muted transition hover:bg-surface-3 hover:text-accent"
        >
          {lang.toUpperCase()}
        </button>
        <button
          type="button"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          title={t('settings.theme')}
          className="grid h-9 w-9 place-items-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-accent"
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>
        {user && <Avatar user={user} size={34} showPresence={false} />}
        <button
          type="button"
          onClick={logout}
          title={t('nav.logout')}
          className="grid h-9 w-9 place-items-center rounded-lg text-muted transition hover:bg-accent-soft hover:text-accent"
        >
          <LogOut size={17} />
        </button>
      </div>
    </nav>
  );
}
