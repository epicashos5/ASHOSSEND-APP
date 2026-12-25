import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  Download,
  FileText,
  Mic,
  Paperclip,
  Pencil,
  Reply,
  Search,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { Attachment, ChatSummary, Message } from '@ashossend/shared';
import { api } from '../lib/api';
import { useApp } from '../store';
import { useI18n } from '../i18n';
import { getSocket } from '../hooks/useRealtime';
import { Avatar } from './Avatar';
import { SpiderLogo } from './SpiderLogo';

interface Props {
  chat: ChatSummary | undefined;
  onBack: () => void;
}

const QUICK_EMOJIS = ['❤️', '👍', '😂', '🔥', '😮', '🙏'];

function dayKey(iso: string): string {
  return new Date(iso).toDateString();
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentView({ attachment, mine }: { attachment: Attachment; mine: boolean }) {
  const { t } = useI18n();
  const isImage = attachment.mime.startsWith('image/');
  const isAudio = attachment.mime.startsWith('audio/');
  if (isImage) {
    return (
      <a href={attachment.url} target="_blank" rel="noreferrer" className="mt-2 block overflow-hidden rounded-xl">
        <img src={attachment.url} alt={attachment.name} className="max-h-64 w-full object-cover" loading="lazy" />
        <span className="mt-1 block truncate text-[11px] opacity-80">{attachment.name}</span>
      </a>
    );
  }
  if (isAudio) {
    return (
      <div className="mt-2 min-w-[200px]">
        <audio controls src={attachment.url} className="h-9 w-full max-w-[260px]" />
        <span className="mt-1 block text-[11px] opacity-80">🎙 {t('chat.voice')}</span>
      </div>
    );
  }
  return (
    <a
      href={attachment.url}
      download={attachment.name}
      className={`mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${
        mine ? 'bg-black/10' : 'bg-surface-2 soft-ring'
      }`}
    >
      <FileText size={16} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
      <span className="shrink-0 opacity-70">{formatSize(attachment.size)}</span>
      <Download size={14} className="shrink-0" />
    </a>
  );
}

export function Conversation({ chat, onBack }: Props) {
  const { t, dir } = useI18n();
  const user = useApp((s) => s.user);
  const contacts = useApp((s) => s.contacts);
  const messages = useApp((s) => s.messages);
  const presence = useApp((s) => s.presence);
  const typing = useApp((s) => s.typing);
  const addMessage = useApp((s) => s.addMessage);
  const patchMessage = useApp((s) => s.patchMessage);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Message | null>(null);
  const [replying, setReplying] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchSender, setSearchSender] = useState('');
  const [searchFrom, setSearchFrom] = useState('');
  const [searchTo, setSearchTo] = useState('');
  const [results, setResults] = useState<Message[] | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const typers = useMemo(
    () =>
      chat
        ? chat.members.filter((id) => id !== user?.id && typing[`${chat.id}:${id}`])
        : [],
    [chat, typing, user?.id],
  );

  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

  function nameFor(id: string): string {
    if (user?.id === id) return user.displayName;
    return contacts.find((c) => c.id === id)?.displayName ?? id.slice(0, 8);
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typers.length]);

  useEffect(() => {
    // عند تغيير المحادثة نreset أدوات البحث والرد والتسجيل
    setShowSearch(false);
    setResults(null);
    setReplying(null);
    setEditing(null);
    setError('');
  }, [chat?.id]);

  if (!chat || !user) {
    return (
      <div className="calm-bg flex h-full flex-col items-center justify-center text-center">
        <SpiderLogo size={150} web className="pulse-soft text-accent opacity-30" />
        <p className="mt-6 text-lg font-bold text-muted">{t('chat.select')}</p>
        <p className="mt-1 text-sm text-muted">{t('chat.selectHint')}</p>
      </div>
    );
  }

  const peerPresence = chat.peer ? (presence[chat.peer.id] ?? chat.peer.presence) : null;
  const presenceLabel =
    peerPresence === 'online' ? t('chat.online') : peerPresence === 'away' ? t('chat.away') : t('chat.offline');
  const canPost = chat.type !== 'channel' || chat.createdBy === user.id;

  async function send(attachment?: Attachment | null, bodyOverride?: string) {
    if (!chat) return;
    const body = (bodyOverride ?? text).trim();
    if (!body && !attachment) return;
    setText('');
    setReplying(null);
    setError('');
    getSocket()?.emit('typing', { chatId: chat.id, typing: false });
    try {
      const { message } = await api.sendMessage(chat.id, body, {
        attachment,
        replyToId: replying?.id ?? null,
      });
      addMessage(message);
    } catch (err) {
      setText(body);
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const attachment = await api.upload(file);
      await send(attachment, file.type.startsWith('image/') ? '' : file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function toggleRecord() {
    setError('');
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(t('common.error'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        if (chunksRef.current.length === 0) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setBusy(true);
        try {
          const attachment = await api.upload(blob as Blob & { name?: string });
          await send(attachment, t('chat.voice'));
        } catch (err) {
          setError(err instanceof Error ? err.message : t('common.error'));
        } finally {
          setBusy(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError(t('common.error'));
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const body = text.trim();
    if (!body) return;
    try {
      const { message } = await api.editMessage(editing.id, body);
      patchMessage(message);
      setEditing(null);
      setText('');
    } catch {
      // ignore
    }
  }

  async function remove(message: Message) {
    try {
      const { message: updated } = await api.deleteMessage(message.id);
      patchMessage(updated);
    } catch {
      // ignore
    }
  }

  async function react(message: Message, emoji: string) {
    try {
      const { message: updated } = await api.react(message.id, emoji);
      patchMessage(updated);
    } catch {
      // ignore
    }
  }

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!chat) return;
    try {
      const { messages: found } = await api.searchMessages(chat.id, {
        q: searchQ.trim(),
        senderId: searchSender,
        from: searchFrom ? new Date(`${searchFrom}T00:00:00`).toISOString() : '',
        to: searchTo ? new Date(`${searchTo}T23:59:59`).toISOString() : '',
      });
      setResults(found);
    } catch {
      setResults([]);
    }
  }

  function jumpTo(id: string) {
    document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  let lastDay = '';

  return (
    <div className="flex h-full flex-col bg-surface">
      <header className="flex items-center gap-3 border-b border-line bg-surface-2 px-4 py-3">
        <button type="button" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-lg text-muted lg:hidden">
          <ArrowLeft size={19} className={dir === 'rtl' ? 'rotate-180' : ''} />
        </button>
        {chat.peer ? (
          <Avatar user={{ ...chat.peer, presence: peerPresence ?? chat.peer.presence }} size={42} />
        ) : (
          <span className="grid h-[42px] w-[42px] place-items-center rounded-full font-bold text-white" style={{ background: chat.avatarColor }}>
            {chat.title.charAt(0)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold text-accent">{chat.title}</p>
          <p className={`truncate text-xs ${typers.length ? 'text-accent' : 'text-muted'}`}>
            {typers.length
              ? t('chat.typing')
              : chat.type === 'channel'
                ? `${chat.members.length} ${t('channels.subscribers')}`
                : chat.type === 'group'
                  ? `${chat.members.length} ${t('chat.members')}`
                  : presenceLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSearch(!showSearch)}
          title={t('chat.search')}
          className={`grid h-9 w-9 place-items-center rounded-xl transition ${
            showSearch ? 'bg-accent text-on-accent' : 'bg-surface-3 text-muted hover:text-accent'
          }`}
        >
          <Search size={17} />
        </button>
      </header>

      {showSearch && (
        <form onSubmit={runSearch} className="space-y-2 border-b border-line bg-surface-2 px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t('chat.search')}
              className="min-w-[150px] flex-1 rounded-lg bg-surface-3 px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-accent"
            />
            <select
              value={searchSender}
              onChange={(e) => setSearchSender(e.target.value)}
              className="rounded-lg bg-surface-3 px-2 py-2 text-xs outline-none"
            >
              <option value="">{t('chat.senderFilter')}</option>
              {chat.members.map((id) => (
                <option key={id} value={id}>{nameFor(id)}</option>
              ))}
            </select>
            <input
              type="date"
              value={searchFrom}
              onChange={(e) => setSearchFrom(e.target.value)}
              title={t('chat.fromDate')}
              className="rounded-lg bg-surface-3 px-2 py-2 text-xs outline-none"
            />
            <input
              type="date"
              value={searchTo}
              onChange={(e) => setSearchTo(e.target.value)}
              title={t('chat.toDate')}
              className="rounded-lg bg-surface-3 px-2 py-2 text-xs outline-none"
            />
            <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-on-accent">
              {t('common.search')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchQ('');
                setSearchSender('');
                setSearchFrom('');
                setSearchTo('');
                setResults(null);
              }}
              className="rounded-lg bg-surface-3 px-3 py-2 text-xs text-muted"
            >
              {t('chat.clearFilters')}
            </button>
          </div>
          {results !== null && (
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
              <p className="px-1 text-[11px] font-bold text-accent">
                {t('chat.searchResults')} · {results.length}
              </p>
              {results.length === 0 ? (
                <p className="px-1 text-xs text-muted">{t('chat.noResults')}</p>
              ) : (
                results.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => jumpTo(m.id)}
                    className="block w-full rounded-lg px-2 py-1.5 text-start text-xs hover:bg-surface-3"
                  >
                    <span className="font-bold">{nameFor(m.senderId)}</span>
                    <span className="mx-2 text-[10px] text-muted">
                      {new Date(m.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                    <span className="block truncate text-muted">
                      {m.body || m.attachment?.name || t('chat.file')}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </form>
      )}

      <div className="calm-bg flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-8">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center text-muted">
            <SpiderLogo size={90} web className="opacity-25 text-accent" />
            <p className="mt-3 text-sm">{t('chat.emptyMessages')}</p>
            {chat.type === 'channel' && <p className="mt-1 text-xs">{chat.description}</p>}
          </div>
        )}

        {messages.map((message) => {
          const showDay = dayKey(message.createdAt) !== lastDay;
          lastDay = dayKey(message.createdAt);
          const mine = message.senderId === user.id;
          const time = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const quoted = message.replyToId ? byId.get(message.replyToId) : null;
          return (
            <div key={message.id} id={`msg-${message.id}`}>
              {showDay && (
                <div className="my-4 flex justify-center">
                  <span className="rounded-full bg-surface-2 px-3 py-1 text-[11px] text-muted soft-ring">
                    {new Date(message.createdAt).toLocaleDateString([], { day: 'numeric', month: 'long' })}
                  </span>
                </div>
              )}
              <div className={`group flex ${mine ? 'justify-end' : 'justify-start'} float-in`}>
                <div className={`max-w-[82%] sm:max-w-[65%] ${mine ? 'text-end' : 'text-start'}`}>
                  {!mine && (chat.type === 'group' || chat.type === 'channel') && (
                    <p className="mb-1 px-1 text-[11px] font-bold text-accent">{nameFor(message.senderId)}</p>
                  )}
                  <div className={mine ? 'message-out' : 'message-in'} dir="auto">
                    {quoted && (
                      <div
                        className={`mb-2 rounded-lg border-s-2 px-2 py-1 text-[11px] opacity-85 ${
                          mine ? 'border-white/70 bg-black/10' : 'border-accent bg-surface-2'
                        }`}
                      >
                        <span className="block font-bold">{nameFor(quoted.senderId)}</span>
                        <span className="block truncate">{quoted.body || quoted.attachment?.name || t('chat.file')}</span>
                      </div>
                    )}
                    {message.deleted ? (
                      <span className="italic opacity-70">—</span>
                    ) : (
                      <>
                        {message.body && <span className="whitespace-pre-wrap">{message.body}</span>}
                        {message.editedAt && <span className="ms-2 text-[10px] opacity-70">✎</span>}
                        {message.attachment && (
                          <AttachmentView attachment={message.attachment} mine={mine} />
                        )}
                      </>
                    )}
                  </div>
                  {message.reactions.length > 0 && (
                    <div className={`mt-1 flex flex-wrap gap-1 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {message.reactions.map((r) => {
                        const active = r.userIds.includes(user.id);
                        return (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => react(message, r.emoji)}
                            className={`rounded-full px-2 py-0.5 text-xs ${
                              active ? 'bg-accent text-on-accent' : 'bg-surface-2 soft-ring'
                            }`}
                          >
                            {r.emoji} {r.userIds.length}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className={`mt-1 flex items-center gap-2 px-1 text-[10px] text-muted ${mine ? 'justify-end' : 'justify-start'}`}>
                    <span>{time}</span>
                    {mine && !message.deleted && message.readBy.length > 1 && (
                      <span className="flex items-center gap-1 text-accent">
                        <CheckCheck size={12} /> {t('chat.read')}
                      </span>
                    )}
                    {!message.deleted && (
                      <span className="flex items-center gap-1.5 opacity-0 transition group-hover:opacity-100">
                        <button type="button" onClick={() => setReplying(message)} title={t('chat.reply')}>
                          <Reply size={11} />
                        </button>
                        <button type="button" onClick={() => react(message, '❤️')} title={t('chat.react')}>
                          <span className="text-[11px]">❤️</span>
                        </button>
                        {mine && (
                          <>
                            <button
                              type="button"
                              onClick={() => { setEditing(message); setText(message.body); }}
                              title="edit"
                            >
                              <Pencil size={11} />
                            </button>
                            <button type="button" onClick={() => remove(message)} title="delete">
                              <Trash2 size={11} />
                            </button>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  {!message.deleted && (
                    <div className={`mt-1 hidden gap-1 group-hover:flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => react(message, emoji)}
                          className="rounded-full bg-surface-2 px-1.5 py-0.5 text-xs soft-ring transition hover:scale-110"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-line bg-surface-2 px-3 py-3 sm:px-5">
        {error && <p className="mb-2 text-xs text-accent-strong">{error}</p>}
        {editing && (
          <div className="mb-2 flex items-center justify-between rounded-lg bg-accent-softer px-3 py-2 text-xs text-accent-strong">
            <span>{t('chat.read')} · {t('settings.profile')}</span>
            <button type="button" onClick={() => { setEditing(null); setText(''); }}><X size={14} /></button>
          </div>
        )}
        {replying && (
          <div className="mb-2 flex items-center justify-between rounded-lg bg-accent-softer px-3 py-2 text-xs text-accent-strong">
            <span className="truncate">
              {t('chat.replyingTo')} {nameFor(replying.senderId)}: {replying.body || replying.attachment?.name || t('chat.file')}
            </span>
            <button type="button" onClick={() => setReplying(null)}><X size={14} /></button>
          </div>
        )}
        {chat.description && chat.type === 'channel' && (
          <p className="mb-2 text-xs text-muted">{chat.description}</p>
        )}
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          {canPost && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                title={t('chat.attach')}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-3 text-muted transition hover:text-accent disabled:opacity-40"
              >
                <Paperclip size={18} />
              </button>
              <button
                type="button"
                onClick={toggleRecord}
                disabled={busy}
                title={recording ? t('chat.stop') : t('chat.record')}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition disabled:opacity-40 ${
                  recording ? 'bg-accent text-on-accent pulse-soft' : 'bg-surface-3 text-muted hover:text-accent'
                }`}
              >
                {recording ? <Square size={15} /> : <Mic size={18} />}
              </button>
            </>
          )}
          <textarea
            value={text}
            disabled={!canPost || busy}
            onChange={(e) => {
              setText(e.target.value);
              if (!editing && chat) getSocket()?.emit('typing', { chatId: chat.id, typing: e.target.value.length > 0 });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (editing) saveEdit();
                else send();
              }
            }}
            rows={1}
            placeholder={canPost ? t('chat.type') : t('channels.onlyOwner')}
            className="max-h-28 flex-1 resize-none rounded-xl border border-line bg-surface-3 px-4 py-3 text-sm outline-none transition focus:border-accent disabled:opacity-60"
          />
          {(canPost || editing) && (
            <button
              type="button"
              onClick={() => (editing ? saveEdit() : send())}
              disabled={busy || !text.trim()}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-on-accent shadow-soft transition hover:bg-accent-strong disabled:opacity-40"
              title={t('chat.send')}
            >
              <Send size={18} className={dir === 'rtl' ? 'rotate-180' : ''} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
