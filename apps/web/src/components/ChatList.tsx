import { useMemo, useState } from 'react';
import { Megaphone, Search, Plus } from 'lucide-react';
import type { ChatSummary } from '@ashossend/shared';
import { useApp } from '../store';
import { useI18n } from '../i18n';
import { Avatar } from './Avatar';
import { SpiderLogo } from './SpiderLogo';

interface Props {
  onSelect: (chat: ChatSummary) => void;
  onNew: () => void;
}

function timeLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export function ChatList({ onSelect, onNew }: Props) {
  const { t, lang } = useI18n();
  const chats = useApp((s) => s.chats);
  const activeId = useApp((s) => s.activeChatId);
  const presence = useApp((s) => s.presence);
  const typing = useApp((s) => s.typing);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (chat) =>
        chat.title.toLowerCase().includes(q) ||
        (chat.lastMessage?.body.toLowerCase().includes(q) ?? false),
    );
  }, [chats, query]);

  return (
    <div className="flex h-full flex-col">
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-accent">{t('chats.title')}</h2>
          <button
            type="button"
            onClick={onNew}
            title={t('chats.new')}
            className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent transition hover:bg-accent hover:text-on-accent"
          >
            <Plus size={18} />
          </button>
        </div>
        <label className="mt-4 flex items-center gap-2 rounded-xl bg-surface-3 px-3 py-2.5">
          <Search size={16} className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder')}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>
      </header>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center">
            <SpiderLogo size={110} web className="pulse-soft text-accent opacity-35" />
            <p className="mt-4 font-bold">{t('chats.empty')}</p>
            <p className="mt-1 text-sm text-muted">{t('chats.emptyHint')}</p>
          </div>
        ) : (
          filtered.map((chat) => {
            const peerPresence = chat.peer ? (presence[chat.peer.id] ?? chat.peer.presence) : null;
            const isTyping = chat.members.some((id) => typing[`${chat.id}:${id}`]);
            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onSelect(chat)}
                className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start transition ${
                  activeId === chat.id ? 'bg-accent-soft' : 'hover:bg-surface-3'
                }`}
              >
                {chat.peer ? (
                  <Avatar user={{ ...chat.peer, presence: peerPresence ?? chat.peer.presence }} size={46} />
                ) : (
                  <span
                    className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full font-bold text-white"
                    style={{ background: chat.avatarColor }}
                  >
                    {chat.type === 'channel' ? <Megaphone size={20} /> : chat.title.charAt(0)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className={`truncate ${chat.unreadCount ? 'font-extrabold' : 'font-bold'}`}>{chat.title}</span>
                    <span className="shrink-0 text-[11px] text-muted">
                      {chat.lastMessage ? timeLabel(chat.lastMessage.createdAt) : ''}
                    </span>
                  </span>
                  <span className="mt-1 flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${isTyping ? 'text-accent' : 'text-muted'}`}>
                      {isTyping
                        ? t('chat.typing')
                        : chat.lastMessage?.deleted
                          ? '—'
                          : chat.lastMessage?.body ||
                            (chat.lastMessage?.attachment
                              ? chat.lastMessage.attachment.mime.startsWith('image/')
                                ? '📷'
                                : chat.lastMessage.attachment.mime.startsWith('audio/')
                                  ? '🎙'
                                  : '📎'
                              : '')}
                    </span>
                    {chat.unreadCount > 0 && (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-on-accent">
                        {chat.unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
      <div className="border-t border-line px-5 py-3 text-center text-[11px] text-muted" dir="ltr">
        {lang.toUpperCase()} · ASHOSSEND 🕸️
      </div>
    </div>
  );
}
