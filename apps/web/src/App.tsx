import { useEffect, useState } from 'react';
import { MessageCircle, Settings, Users } from 'lucide-react';
import { accentCssVariables } from '@ashossend/shared';
import { api } from './lib/api';
import { useApp } from './store';
import { I18nProvider, useI18n } from './i18n';
import { useRealtime, getSocket } from './hooks/useRealtime';
import { AuthScreen } from './components/AuthScreen';
import { NavRail, type View } from './components/NavRail';
import { ChatList } from './components/ChatList';
import { ContactsPanel } from './components/ContactsPanel';
import { Conversation } from './components/Conversation';
import { SettingsPanel } from './components/SettingsPanel';
import type { ChatSummary } from '@ashossend/shared';

function Shell() {
  const { t } = useI18n();
  const token = useApp((s) => s.token);
  const logout = useApp((s) => s.logout);
  const setUser = useApp((s) => s.setUser);
  const setChats = useApp((s) => s.setChats);
  const setContacts = useApp((s) => s.setContacts);
  const setPresence = useApp((s) => s.setPresence);
  const setActiveChat = useApp((s) => s.setActiveChat);
  const setMessages = useApp((s) => s.setMessages);
  const chats = useApp((s) => s.chats);
  const activeChatId = useApp((s) => s.activeChatId);
  const accent = useApp((s) => s.accent);
  const theme = useApp((s) => s.theme);

  const [view, setView] = useState<View>('chats');
  const [mobileChat, setMobileChat] = useState(false);

  useRealtime(token);

  useEffect(() => {
    const root = document.documentElement;
    for (const [key, value] of Object.entries(accentCssVariables(accent))) {
      root.style.setProperty(key, value);
    }
    root.dataset.theme = theme;
  }, [accent, theme]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([api.me(), api.chats(), api.contacts()])
      .then(([me, chatData, contactData]) => {
        if (cancelled) return;
        setUser(me.user);
        setChats(chatData.chats);
        setContacts(contactData.contacts);
        for (const chat of chatData.chats) {
          if (chat.peer) setPresence(chat.peer.id, chat.peer.presence);
        }
        for (const contact of contactData.contacts) setPresence(contact.id, contact.presence);
      })
      .catch(() => {
        if (!cancelled) logout();
      });
    return () => {
      cancelled = true;
    };
  }, [token, setUser, setChats, setContacts, setPresence, logout]);

  useEffect(() => {
    if (!activeChatId) return;
    const socket = getSocket();
    socket?.emit('chat:join', activeChatId);
    setMessages([]);
    api
      .messages(activeChatId)
      .then(({ messages }) => setMessages(messages))
      .catch(() => undefined);
    api.markRead(activeChatId).catch(() => undefined);
  }, [activeChatId, setMessages]);

  const activeChat: ChatSummary | undefined = chats.find((chat) => chat.id === activeChatId);

  function selectChat(chat: ChatSummary) {
    setActiveChat(chat.id);
    setMobileChat(true);
  }

  function changeView(next: View) {
    setView(next);
    setMobileChat(false);
  }

  if (!token) return <AuthScreen />;

  const mobileNavItems: { id: View; icon: typeof MessageCircle; label: string }[] = [
    { id: 'chats', icon: MessageCircle, label: t('nav.chats') },
    { id: 'contacts', icon: Users, label: t('nav.contacts') },
    { id: 'settings', icon: Settings, label: t('nav.settings') },
  ];

  return (
    <div className="flex h-full w-full overflow-hidden bg-surface">
      <div className="hidden md:flex">
        <NavRail view={view} onView={changeView} />
      </div>

      <aside
        className={`${
          mobileChat ? 'hidden' : 'flex'
        } h-full w-full shrink-0 flex-col border-e border-line bg-surface-2 md:flex md:w-[330px] lg:w-[360px]`}
      >
        {view === 'chats' && <ChatList onSelect={selectChat} onNew={() => changeView('contacts')} />}
        {view === 'contacts' && <ContactsPanel onChat={selectChat} />}
        {view === 'settings' && <SettingsPanel />}
      </aside>

      <main className={`${mobileChat ? 'flex' : 'hidden'} h-full min-w-0 flex-1 md:flex`}>
        <Conversation chat={activeChat} onBack={() => setMobileChat(false)} />
      </main>

      <nav className="fixed bottom-0 z-20 flex w-full items-center justify-around border-t border-line bg-surface-2 py-2 md:hidden">
        {mobileNavItems.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => changeView(id)}
            className={`flex flex-col items-center gap-1 px-4 text-[10px] ${
              view === id ? 'text-accent' : 'text-muted'
            }`}
          >
            <Icon size={19} strokeWidth={view === id ? 2.4 : 1.8} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <Shell />
    </I18nProvider>
  );
}
