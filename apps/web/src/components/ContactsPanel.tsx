import { useEffect, useState } from 'react';
import { Megaphone, MessageCircle, Plus, Search, Users } from 'lucide-react';
import { LANGUAGES, type ChatSummary, type User } from '@ashossend/shared';
import { api } from '../lib/api';
import { useApp } from '../store';
import { useI18n } from '../i18n';
import { Avatar } from './Avatar';

interface Props {
  onChat: (chat: ChatSummary) => void;
}

export function ContactsPanel({ onChat }: Props) {
  const { t } = useI18n();
  const contacts = useApp((s) => s.contacts);
  const addContact = useApp((s) => s.addContact);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [error, setError] = useState('');
  const [groupMode, setGroupMode] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [channelMode, setChannelMode] = useState(false);
  const [channelName, setChannelName] = useState('');
  const [channelDesc, setChannelDesc] = useState('');
  const [discovered, setDiscovered] = useState<
    (ChatSummary & { joined: boolean; subscriberCount: number })[]
  >([]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .searchUsers(q)
        .then(({ users }) => setResults(users.filter((u) => !contacts.some((c) => c.id === u.id))))
        .catch(() => setResults([]));
    }, 280);
    return () => clearTimeout(timer);
  }, [query, contacts]);

  async function add(username: string) {
    setError('');
    try {
      const { contact } = await api.addContact(username);
      addContact(contact);
      setQuery('');
      setResults([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }

  async function openChat(user: User) {
    const { chat } = await api.createDirect(user.id);
    useApp.getState().upsertChat(chat);
    onChat(chat);
  }

  async function createGroup() {
    if (groupName.trim().length < 2 || selected.length === 0) return;
    const { chat } = await api.createGroup(groupName.trim(), selected);
    useApp.getState().upsertChat(chat);
    setGroupMode(false);
    setGroupName('');
    setSelected([]);
    onChat(chat);
  }

  async function loadChannels() {
    try {
      const { channels } = await api.discoverChannels();
      setDiscovered(channels);
    } catch {
      setDiscovered([]);
    }
  }

  async function createChannel() {
    if (channelName.trim().length < 2) return;
    setError('');
    try {
      const { chat } = await api.createChannel(channelName.trim(), channelDesc.trim());
      useApp.getState().upsertChat(chat);
      setChannelName('');
      setChannelDesc('');
      await loadChannels();
      onChat(chat);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }

  async function joinChannel(id: string) {
    try {
      const { chat } = await api.joinChannel(id);
      useApp.getState().upsertChat(chat);
      await loadChannels();
      onChat(chat);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-accent">{t('contacts.title')}</h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setChannelMode(!channelMode);
                setGroupMode(false);
                if (!channelMode) loadChannels();
              }}
              title={t('channels.title')}
              className={`grid h-9 w-9 place-items-center rounded-xl transition ${
                channelMode ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent'
              }`}
            >
              <Megaphone size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                setGroupMode(!groupMode);
                setChannelMode(false);
              }}
              title={t('chat.group')}
              className={`grid h-9 w-9 place-items-center rounded-xl transition ${
                groupMode ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent'
              }`}
            >
              <Users size={18} />
            </button>
          </div>
        </div>
        <label className="mt-4 flex items-center gap-2 rounded-xl bg-surface-3 px-3 py-2.5">
          <Search size={16} className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('contacts.addHint')}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>
        {error && <p className="mt-2 text-xs text-accent-strong">{error}</p>}
      </header>

      {groupMode && (
        <div className="mx-4 mb-3 rounded-xl border border-line bg-surface-2 p-3">
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder={t('chat.group')}
            className="w-full rounded-lg bg-surface-3 px-3 py-2 text-sm outline-none"
          />
          <div className="mt-3 max-h-40 space-y-1 overflow-y-auto">
            {contacts.map((contact) => (
              <label key={contact.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-3">
                <input
                  type="checkbox"
                  checked={selected.includes(contact.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? [...selected, contact.id] : selected.filter((id) => id !== contact.id),
                    )
                  }
                  className="accent-[var(--accent)]"
                />
                <span className="text-sm">{contact.displayName}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={createGroup}
            className="mt-3 w-full rounded-lg bg-accent py-2 text-sm font-bold text-on-accent"
          >
            {t('chats.new')}
          </button>
        </div>
      )}

      {channelMode && (
        <div className="mx-4 mb-3 space-y-3 rounded-xl border border-line bg-surface-2 p-3">
          <p className="text-xs font-bold text-accent">{t('channels.create')}</p>
          <input
            value={channelName}
            onChange={(e) => setChannelName(e.target.value)}
            placeholder={t('channels.name')}
            className="w-full rounded-lg bg-surface-3 px-3 py-2 text-sm outline-none"
          />
          <input
            value={channelDesc}
            onChange={(e) => setChannelDesc(e.target.value)}
            placeholder={t('channels.description')}
            className="w-full rounded-lg bg-surface-3 px-3 py-2 text-sm outline-none"
          />
          <button
            type="button"
            onClick={createChannel}
            className="w-full rounded-lg bg-accent py-2 text-sm font-bold text-on-accent"
          >
            {t('channels.create')}
          </button>
          <p className="pt-1 text-xs font-bold text-accent">{t('channels.discover')}</p>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {discovered.length === 0 && <p className="text-xs text-muted">{t('chat.noResults')}</p>}
            {discovered.map((ch) => (
              <div key={ch.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white" style={{ background: ch.avatarColor }}>
                  <Megaphone size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{ch.name}</span>
                  <span className="block truncate text-[11px] text-muted">
                    {ch.description || `${ch.subscriberCount} ${t('channels.subscribers')}`}
                  </span>
                </span>
                {ch.joined ? (
                  <button
                    type="button"
                    onClick={() => {
                      useApp.getState().setActiveChat(ch.id);
                      onChat(ch);
                    }}
                    className="rounded-lg bg-surface-3 px-2 py-1 text-[11px] text-muted"
                  >
                    {t('channels.joined')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => joinChannel(ch.id)}
                    className="rounded-lg bg-accent px-2 py-1 text-[11px] font-bold text-on-accent"
                  >
                    {t('channels.join')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {query.trim().length >= 2 && results.length > 0 && (
          <div className="mb-2">
            <p className="px-3 py-2 text-xs font-bold text-muted">{t('common.search')}</p>
            {results.map((user) => (
              <div key={user.id} className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-surface-3">
                <Avatar user={user} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{user.displayName}</span>
                  <span className="block truncate text-xs text-muted" dir="ltr">@{user.username}</span>
                </span>
                <button
                  type="button"
                  onClick={() => add(user.username)}
                  title={t('contacts.add')}
                  className="grid h-8 w-8 place-items-center rounded-lg bg-accent-soft text-accent"
                >
                  <Plus size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        {contacts.length === 0 ? (
          <div className="flex h-2/3 flex-col items-center justify-center px-8 text-center text-sm text-muted">
            {t('contacts.empty')}
          </div>
        ) : (
          contacts.map((contact) => (
            <div key={contact.id} className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface-3">
              <Avatar user={contact} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{contact.displayName}</span>
                <span className="block truncate text-xs text-muted" dir="ltr">@{contact.username}</span>
              </span>
              <button
                type="button"
                onClick={() => openChat(contact)}
                title={t('contacts.message')}
                className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent transition hover:bg-accent hover:text-on-accent"
              >
                <MessageCircle size={17} />
              </button>
            </div>
          ))
        )}
      </div>
      <div className="border-t border-line px-5 py-3 text-center text-[11px] text-muted" dir="ltr">
        {LANGUAGES.length} LANGUAGES · ASHOSSEND
      </div>
    </div>
  );
}
