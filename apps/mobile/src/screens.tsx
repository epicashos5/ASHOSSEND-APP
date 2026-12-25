import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { ACCENTS, LANGUAGES, readableTextOn, translate, type Attachment, type ChatSummary, type Message, type User } from '@ashossend/shared';
import { api, fileUrl, getApiUrl } from './api';
import { useApp } from './store';
import { Avatar, Button, Field, Mark, palette } from './ui';

type T = (key: Parameters<typeof translate>[1]) => string;
type Screen = 'auth' | 'chats' | 'contacts' | 'chat' | 'settings';

function useTheme() {
  const accent = useApp((s) => s.accent);
  const theme = useApp((s) => s.theme);
  return useMemo(() => ({ ...palette(accent, theme), theme }), [accent, theme]);
}

function attachmentLabel(a: Attachment, t: T): string {
  if (a.mime.startsWith('image/')) return `📷 ${t('chat.attach')}`;
  if (a.mime.startsWith('audio/')) return `🎙 ${t('chat.voice')}`;
  return `📎 ${a.name}`;
}

function AudioBubble({
  attachment,
  mine,
  c,
  t,
}: {
  attachment: Attachment;
  mine: boolean;
  c: ReturnType<typeof useTheme>;
  t: T;
}) {
  const [playing, setPlaying] = useState(false);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);

  useEffect(() => () => playerRef.current?.pause(), []);

  function toggle() {
    try {
      if (playerRef.current?.playing) {
        playerRef.current.pause();
        setPlaying(false);
        return;
      }
      if (!playerRef.current) {
        playerRef.current = createAudioPlayer(fileUrl(attachment.url));
      } else {
        playerRef.current.replace(fileUrl(attachment.url));
      }
      playerRef.current.play();
      setPlaying(true);
    } catch {
      Alert.alert(t('common.error'), attachment.name);
    }
  }

  return (
    <Pressable
      onPress={toggle}
      style={{
        marginTop: 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 12,
        backgroundColor: mine ? 'rgba(0,0,0,0.12)' : c.soft,
      }}
    >
      <Text style={{ color: mine ? c.onAccent : c.accent, fontWeight: '700' }}>
        {playing ? '⏸' : '▶'} {t('chat.voice')}
      </Text>
    </Pressable>
  );
}

function Header({ title, t, onSettings, onLang }: { title: string; t: T; onSettings?: () => void; onLang?: () => void }) {
  const c = useTheme();
  return (
    <View style={[styles.header, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Mark size={38} />
      <View style={{ flex: 1, marginStart: 10 }}>
        <Text style={[styles.headerTitle, { color: c.accent }]}>ASHOSSEND</Text>
        <Text style={{ fontSize: 11, color: c.muted }}>{title}</Text>
      </View>
      {onLang && (
        <Pressable onPress={onLang} style={[styles.iconButton, { backgroundColor: c.card }]}>
          <Text style={{ color: c.accent, fontWeight: '700', fontSize: 11 }}>{useApp.getState().lang.toUpperCase()}</Text>
        </Pressable>
      )}
      {onSettings && (
        <Pressable onPress={onSettings} style={[styles.iconButton, { backgroundColor: c.card }]}>
          <Text style={{ color: c.accent, fontSize: 17 }}>⚙</Text>
        </Pressable>
      )}
    </View>
  );
}

export function AuthScreen() {
  const c = useTheme();
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  const setAuth = useApp((s) => s.setAuth);
  const t: T = (key) => translate(lang, key);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    setBusy(true);
    try {
      const result =
        mode === 'login'
          ? await api.login(username, password)
          : await api.register(username, password, displayName || username, lang);
      setAuth(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[styles.center, { backgroundColor: c.bg }]} keyboardShouldPersistTaps="handled">
      <Mark size={84} />
      <Text style={[styles.h1, { color: c.accent, marginTop: 14 }]}>{t('app.name')}</Text>
      <Text style={{ color: c.muted, marginBottom: 6 }}>{t('app.tagline')}</Text>
      <Text style={{ color: c.muted, fontSize: 11, marginBottom: 22, direction: 'ltr' }}>{getApiUrl()}</Text>

      <View style={styles.langRow}>
        {LANGUAGES.map((item) => (
          <Pressable
            key={item.code}
            onPress={() => setLang(item.code)}
            style={[styles.langChip, { backgroundColor: lang === item.code ? c.accent : c.card }]}
          >
            <Text style={{ color: lang === item.code ? c.onAccent : c.muted, fontWeight: '700', fontSize: 11 }}>
              {item.code.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[styles.h2, { color: c.accent }]}>{mode === 'login' ? t('auth.login') : t('auth.register')}</Text>
        <Field label={t('auth.username')} value={username} onChange={setUsername} placeholder="asho" colors={c} />
        {mode === 'register' && (
          <Field label={t('auth.displayName')} value={displayName} onChange={setDisplayName} colors={c} />
        )}
        <Field label={t('auth.password')} value={password} onChange={setPassword} secure colors={c} />
        {error ? <Text style={{ color: c.accent, marginBottom: 10 }}>{error}</Text> : null}
        <Button color={c.accent} textColor={c.onAccent} onPress={submit} disabled={busy}>
          {busy ? t('common.loading') : mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
        </Button>
        <Pressable onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} style={{ marginTop: 14 }}>
          <Text style={{ color: c.accent, textAlign: 'center' }}>
            {mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

export function ChatsScreen({ onOpenChat, onContacts, onSettings }: { onOpenChat: () => void; onContacts: () => void; onSettings: () => void }) {
  const c = useTheme();
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  const chats = useApp((s) => s.chats);
  const presence = useApp((s) => s.presence);
  const typing = useApp((s) => s.typing);
  const setActiveChat = useApp((s) => s.setActiveChat);
  const t: T = (key) => translate(lang, key);
  const [query, setQuery] = useState('');

  const filtered = chats.filter((chat) => chat.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <Header
        title={t('nav.chats')}
        t={t}
        onLang={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        onSettings={onSettings}
      />
      <View style={[styles.search, { backgroundColor: c.card }]}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('search.placeholder')}
          placeholderTextColor={c.muted}
          style={{ color: c.text, flex: 1, paddingVertical: 8 }}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 90 }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => { setActiveChat(item.id); onOpenChat(); }}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.soft : c.surface, borderColor: c.line }]}
          >
            {item.peer ? (
              <Avatar user={{ ...item.peer, presence: presence[item.peer.id] ?? item.peer.presence }} size={46} />
            ) : (
              <View style={[styles.groupAvatar, { backgroundColor: item.avatarColor }]}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>
                  {item.type === 'channel' ? '📢' : item.title.charAt(0)}
                </Text>
              </View>
            )}
            <View style={{ flex: 1, marginStart: 12 }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.rowTitle, { color: c.text }]}>{item.title}</Text>
                {item.unreadCount > 0 && (
                  <View style={[styles.badge, { backgroundColor: c.accent }]}>
                    <Text style={{ color: c.onAccent, fontSize: 11, fontWeight: '700' }}>{item.unreadCount}</Text>
                  </View>
                )}
              </View>
              <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={1}>
                {item.members.some((id) => typing[`${item.id}:${id}`])
                  ? t('chat.typing')
                  : item.lastMessage?.deleted
                    ? '—'
                    : item.lastMessage?.attachment
                      ? attachmentLabel(item.lastMessage.attachment, t)
                      : (item.lastMessage?.body || t('chat.emptyMessages'))}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Mark size={78} />
            <Text style={{ color: c.muted, marginTop: 12 }}>{t('chats.empty')}</Text>
          </View>
        }
      />
      <Pressable onPress={onContacts} style={[styles.fab, { backgroundColor: c.accent }]}>
        <Text style={{ color: c.onAccent, fontSize: 26, lineHeight: 30 }}>+</Text>
      </Pressable>
    </View>
  );
}

export function ContactsScreen({ onOpenChat, onChats }: { onOpenChat: () => void; onChats: () => void }) {
  const c = useTheme();
  const lang = useApp((s) => s.lang);
  const t: T = (key) => translate(lang, key);
  const contacts = useApp((s) => s.contacts);
  const setContacts = useApp((s) => s.setContacts);
  const setActiveChat = useApp((s) => s.setActiveChat);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [groupName, setGroupName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [channelMode, setChannelMode] = useState(false);
  const [channelName, setChannelName] = useState('');
  const [channelDesc, setChannelDesc] = useState('');
  const [discovered, setDiscovered] = useState<
    (ChatSummary & { joined: boolean; subscriberCount: number })[]
  >([]);

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); return; }
    const timer = setTimeout(() => {
      api.searchUsers(query.trim()).then(({ users }) => setResults(users.filter((u) => !contacts.some((x) => x.id === u.id)))).catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, contacts]);

  async function addContact(username: string) {
    try {
      const { contact } = await api.addContact(username);
      useApp.getState().setContacts([...contacts, contact]);
      setQuery('');
      setResults([]);
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
    }
  }

  async function open(user: User) {
    const { chat } = await api.createDirect(user.id);
    useApp.setState({ chats: [chat, ...useApp.getState().chats.filter((x) => x.id !== chat.id)] });
    setActiveChat(chat.id);
    onOpenChat();
  }

  async function createGroup() {
    if (groupName.trim().length < 2 || selected.length === 0) return;
    const { chat } = await api.createGroup(groupName.trim(), selected);
    useApp.setState({ chats: [chat, ...useApp.getState().chats.filter((x) => x.id !== chat.id)] });
    setGroupName('');
    setSelected([]);
    setActiveChat(chat.id);
    onOpenChat();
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
    try {
      const { chat } = await api.createChannel(channelName.trim(), channelDesc.trim());
      useApp.setState({ chats: [chat, ...useApp.getState().chats.filter((x) => x.id !== chat.id)] });
      setChannelName('');
      setChannelDesc('');
      await loadChannels();
      setActiveChat(chat.id);
      onOpenChat();
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
    }
  }

  async function joinChannel(id: string) {
    try {
      const { chat } = await api.joinChannel(id);
      useApp.setState({ chats: [chat, ...useApp.getState().chats.filter((x) => x.id !== chat.id)] });
      await loadChannels();
      setActiveChat(chat.id);
      onOpenChat();
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <Header title={t('nav.contacts')} t={t} onSettings={onChats} />
      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <Button
          color={channelMode ? c.accent : c.card}
          textColor={channelMode ? c.onAccent : c.accent}
          outline={!channelMode}
          onPress={() => {
            if (!channelMode) loadChannels();
            setChannelMode(!channelMode);
          }}
        >
          📢 {t('channels.title')}
        </Button>
        {channelMode && (
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, marginTop: 10 }]}>
            <Text style={[styles.h2, { color: c.accent }]}>{t('channels.create')}</Text>
            <Field label={t('channels.name')} value={channelName} onChange={setChannelName} colors={c} />
            <Field label={t('channels.description')} value={channelDesc} onChange={setChannelDesc} colors={c} />
            <Button color={c.accent} textColor={c.onAccent} onPress={createChannel}>{t('channels.create')}</Button>
            <Text style={[styles.h2, { color: c.accent, marginTop: 14 }]}>{t('channels.discover')}</Text>
            {discovered.length === 0 && <Text style={{ color: c.muted }}>{t('chat.noResults')}</Text>}
            {discovered.map((ch) => (
              <View key={ch.id} style={[styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
                <Text style={{ fontSize: 20 }}>📢</Text>
                <View style={{ flex: 1, marginStart: 10 }}>
                  <Text style={{ color: c.text, fontWeight: '700' }}>{ch.name}</Text>
                  <Text style={{ color: c.muted, fontSize: 11 }} numberOfLines={1}>
                    {ch.description || `${ch.subscriberCount} ${t('channels.subscribers')}`}
                  </Text>
                </View>
                {ch.joined ? (
                  <Pressable
                    onPress={() => { setActiveChat(ch.id); onOpenChat(); }}
                    style={[styles.iconButton, { backgroundColor: c.soft }]}
                  >
                    <Text style={{ color: c.accent, fontSize: 10 }}>{t('channels.joined')}</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => joinChannel(ch.id)}
                    style={[styles.iconButton, { backgroundColor: c.accent }]}
                  >
                    <Text style={{ color: c.onAccent, fontSize: 10 }}>{t('channels.join')}</Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('contacts.addHint')}
          placeholderTextColor={c.muted}
          style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.line }]}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
          <TextInput
            value={groupName}
            onChangeText={setGroupName}
            placeholder={t('chat.group')}
            placeholderTextColor={c.muted}
            style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.line, flex: 1 }]}
          />
          <Button color={c.accent} textColor={c.onAccent} onPress={createGroup}>{t('chats.new')}</Button>
        </View>
      </View>
      <FlatList
        data={results.length ? results : contacts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 90 }}
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Avatar user={item} size={42} />
            <View style={{ flex: 1, marginStart: 10 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>{item.displayName}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>@{item.username}</Text>
            </View>
            {results.length ? (
              <Pressable onPress={() => addContact(item.username)} style={[styles.iconButton, { backgroundColor: c.soft }]}>
                <Text style={{ color: c.accent, fontWeight: '700' }}>+</Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  onPress={() => setSelected(selected.includes(item.id) ? selected.filter((x) => x !== item.id) : [...selected, item.id])}
                  style={[styles.iconButton, { backgroundColor: selected.includes(item.id) ? c.accent : c.card }]}
                >
                  <Text style={{ color: selected.includes(item.id) ? c.onAccent : c.muted }}>✓</Text>
                </Pressable>
                <Pressable onPress={() => open(item)} style={[styles.iconButton, { backgroundColor: c.soft }]}>
                  <Text style={{ color: c.accent }}>➤</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
        ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>{t('contacts.empty')}</Text>}
      />
      <Pressable onPress={onChats} style={[styles.fab, { backgroundColor: c.accent }]}>
        <Text style={{ color: c.onAccent, fontSize: 22 }}>‹</Text>
      </Pressable>
    </View>
  );
}

export function ChatScreen({ onBack }: { onBack: () => void }) {
  const c = useTheme();
  const lang = useApp((s) => s.lang);
  const t: T = (key) => translate(lang, key);
  const user = useApp((s) => s.user);
  const contacts = useApp((s) => s.contacts);
  const chats = useApp((s) => s.chats);
  const activeId = useApp((s) => s.activeChatId);
  const messages = useApp((s) => s.messages);
  const presence = useApp((s) => s.presence);
  const typing = useApp((s) => s.typing);
  const addMessage = useApp((s) => s.addMessage);
  const patchMessage = useApp((s) => s.patchMessage);
  const [text, setText] = useState('');
  const [replying, setReplying] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchSender, setSearchSender] = useState('');
  const [searchFrom, setSearchFrom] = useState('');
  const [searchTo, setSearchTo] = useState('');
  const [results, setResults] = useState<Message[] | null>(null);
  const [recording, setRecording] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const itemRefs = useRef<Record<string, View | null>>({});
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recState = useAudioRecorderState(recorder, 500);
  const chat: ChatSummary | undefined = chats.find((x) => x.id === activeId);
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, [messages.length]);

  useEffect(() => {
    setShowSearch(false);
    setResults(null);
    setReplying(null);
  }, [activeId]);

  if (!chat || !user) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <Text style={{ color: c.muted }}>{t('chat.select')}</Text>
      </View>
    );
  }

  function nameFor(id: string): string {
    if (id === user?.id) return user.displayName;
    return contacts.find((x) => x.id === id)?.displayName ?? id.slice(0, 8);
  }

  async function send(attachment?: Attachment | null, bodyOverride?: string) {
    if (!chat) return;
    const body = (bodyOverride ?? text).trim();
    if (!body && !attachment) return;
    setText('');
    setReplying(null);
    try {
      const { message } = await api.sendMessage(chat.id, body, {
        attachment,
        replyToId: replying?.id ?? null,
      });
      addMessage(message);
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
      setText(body);
    }
  }

  async function pickImage() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setBusy(true);
    try {
      const attachment = await api.upload(
        asset.uri,
        asset.fileName ?? `media-${Date.now()}`,
        asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
      );
      await send(attachment, '');
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  }

  async function pickFile() {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setBusy(true);
    try {
      const attachment = await api.upload(
        asset.uri,
        asset.name,
        asset.mimeType ?? 'application/octet-stream',
      );
      await send(attachment, asset.name);
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecord() {
    if (recording) {
      setRecording(false);
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) return;
      setBusy(true);
      try {
        const attachment = await api.upload(uri, `voice-${Date.now()}.m4a`, 'audio/mp4');
        await send(attachment, t('chat.voice'));
      } catch (err) {
        Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
      } finally {
        setBusy(false);
      }
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('common.error'));
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync(RecordingPresets.LOW_QUALITY);
      recorder.record();
      setRecording(true);
    } catch {
      Alert.alert(t('common.error'));
    }
  }

  async function react(message: Message, emoji: string) {
    try {
      const { message: updated } = await api.react(message.id, emoji);
      patchMessage(updated);
    } catch { /* ignore */ }
  }

  async function remove(message: Message) {
    Alert.alert(t('common.close'), message.body || attachmentLabel(message.attachment!, t), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: 'OK',
        onPress: async () => {
          try {
            const { message: updated } = await api.deleteMessage(message.id);
            patchMessage(updated);
          } catch { /* ignore */ }
        },
      },
    ]);
  }

  function messageActions(message: Message) {
    const buttons: {
      text: string;
      style?: 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      { text: t('chat.reply'), onPress: () => setReplying(message) },
      { text: '❤️', onPress: () => react(message, '❤️') },
      { text: '👍', onPress: () => react(message, '👍') },
      { text: '😂', onPress: () => react(message, '😂') },
      ...(message.senderId === user?.id && !message.deleted
        ? [{ text: t('common.close'), style: 'destructive' as const, onPress: () => remove(message) }]
        : []),
      { text: t('common.cancel'), style: 'cancel' },
    ];
    Alert.alert(t('chat.react'), message.body || attachmentLabel(message.attachment!, t), buttons);
  }

  async function runSearch() {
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
    setShowSearch(false);
    const node = itemRefs.current[id];
    (node as unknown as { measureLayout?: (a: unknown, cb: (x: number, y: number) => void, err: () => void) => void })
      ?.measureLayout?.(scrollRef.current, (_x, y) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 100), animated: true });
      }, () => undefined);
  }

  const canPost = chat.type !== 'channel' || chat.createdBy === user.id;
  const peerPresence = chat.peer ? (presence[chat.peer.id] ?? chat.peer.presence) : undefined;
  const typers = chat.members.filter((id) => id !== user.id && typing[`${chat.id}:${id}`]);

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Pressable onPress={onBack} style={[styles.iconButton, { backgroundColor: c.card }]}>
          <Text style={{ color: c.accent }}>→</Text>
        </Pressable>
        {chat.peer && <Avatar user={chat.peer} size={36} presence={peerPresence} />}
        <View style={{ flex: 1, marginStart: 10 }}>
          <Text style={[styles.headerTitle, { color: c.accent }]} numberOfLines={1}>{chat.title}</Text>
          <Text style={{ fontSize: 11, color: typers.length ? c.accent : c.muted }} numberOfLines={1}>
            {typers.length
              ? t('chat.typing')
              : chat.type === 'channel'
                ? `${chat.members.length} ${t('channels.subscribers')}`
                : chat.type === 'group'
                  ? `${chat.members.length} ${t('chat.members')}`
                  : peerPresence
                    ? translate(lang, `presence.${peerPresence}` as Parameters<typeof translate>[1])
                    : chat.description}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowSearch(!showSearch)}
          style={[styles.iconButton, { backgroundColor: showSearch ? c.accent : c.card }]}
        >
          <Text style={{ color: showSearch ? c.onAccent : c.accent }}>🔍</Text>
        </Pressable>
      </View>

      {showSearch && (
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, margin: 10, marginBottom: 0 }]}>
          <TextInput
            value={searchQ}
            onChangeText={setSearchQ}
            placeholder={t('chat.search')}
            placeholderTextColor={c.muted}
            style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.line }]}
          />
          <ScrollView horizontal style={{ marginTop: 8 }}>
            <Pressable
              onPress={() => setSearchSender('')}
              style={[styles.langChip, { backgroundColor: !searchSender ? c.accent : c.card, marginBottom: 8 }]}
            >
              <Text style={{ color: !searchSender ? c.onAccent : c.muted, fontSize: 11 }}>{t('chat.senderFilter')}</Text>
            </Pressable>
            {chat.members.map((id) => (
              <Pressable
                key={id}
                onPress={() => setSearchSender(id)}
                style={[styles.langChip, { backgroundColor: searchSender === id ? c.accent : c.card, marginBottom: 8 }]}
              >
                <Text style={{ color: searchSender === id ? c.onAccent : c.muted, fontSize: 11 }}>{nameFor(id)}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={searchFrom}
              onChangeText={setSearchFrom}
              placeholder={t('chat.fromDate')}
              placeholderTextColor={c.muted}
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.line, flex: 1, paddingVertical: 6 }]}
            />
            <TextInput
              value={searchTo}
              onChangeText={setSearchTo}
              placeholder={t('chat.toDate')}
              placeholderTextColor={c.muted}
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.line, flex: 1, paddingVertical: 6 }]}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Button color={c.accent} textColor={c.onAccent} onPress={runSearch}>{t('common.search')}</Button>
            <Button
              color={c.card}
              textColor={c.muted}
              onPress={() => { setSearchQ(''); setSearchSender(''); setSearchFrom(''); setSearchTo(''); setResults(null); }}
            >
              {t('chat.clearFilters')}
            </Button>
          </View>
          {results !== null && (
            <View style={{ maxHeight: 150, marginTop: 8 }}>
              <Text style={{ color: c.accent, fontWeight: '700', fontSize: 12 }}>
                {t('chat.searchResults')} · {results.length}
              </Text>
              {results.length === 0 && <Text style={{ color: c.muted }}>{t('chat.noResults')}</Text>}
              <ScrollView>
                {results.map((m) => (
                  <Pressable
                    key={m.id}
                    onPress={() => jumpTo(m.id)}
                    style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.line }}
                  >
                    <Text style={{ color: c.text, fontWeight: '700', fontSize: 12 }}>{nameFor(m.senderId)}</Text>
                    <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={1}>
                      {m.body || m.attachment?.name || t('chat.file')}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      )}

      <ScrollView ref={scrollRef} style={{ flex: 1, padding: 16 }} contentContainerStyle={{ gap: 10, justifyContent: 'flex-end', minHeight: '100%' }}>
        {messages.length === 0 && (
          <Text style={{ color: c.muted, textAlign: 'center', marginTop: 60 }}>
            {chat.type === 'channel' && chat.description ? chat.description : t('chat.emptyMessages')}
          </Text>
        )}
        {messages.map((message) => {
          const mine = message.senderId === user.id;
          const quoted = message.replyToId ? byId.get(message.replyToId) : null;
          const a = message.attachment;
          return (
            <View
              key={message.id}
              ref={(node) => { itemRefs.current[message.id] = node; }}
              style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%' }}
            >
              <Pressable
                onLongPress={() => !message.deleted && messageActions(message)}
                style={{
                  backgroundColor: mine ? c.accent : c.card,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                }}
              >
                {!mine && (chat.type === 'group' || chat.type === 'channel') && (
                  <Text style={{ color: c.accent, fontWeight: '700', fontSize: 11 }}>{nameFor(message.senderId)}</Text>
                )}
                {quoted && (
                  <View style={{ marginBottom: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: mine ? 'rgba(0,0,0,0.12)' : c.soft }}>
                    <Text style={{ color: mine ? c.onAccent : c.accent, fontSize: 11, fontWeight: '700' }}>
                      {nameFor(quoted.senderId)}
                    </Text>
                    <Text style={{ color: mine ? c.onAccent : c.muted, fontSize: 11 }} numberOfLines={1}>
                      {quoted.body || quoted.attachment?.name || t('chat.file')}
                    </Text>
                  </View>
                )}
                {message.deleted ? (
                  <Text style={{ color: mine ? c.onAccent : c.text, fontSize: 15 }}>—</Text>
                ) : (
                  <>
                    {!!message.body && (
                      <Text style={{ color: mine ? c.onAccent : c.text, fontSize: 15 }}>
                        {message.body}{message.editedAt ? ' ✎' : ''}
                      </Text>
                    )}
                    {a && a.mime.startsWith('image/') && (
                      <Image
                        source={{ uri: fileUrl(a.url) }}
                        style={{ width: 210, height: 160, borderRadius: 12, marginTop: 8 }}
                        resizeMode="cover"
                      />
                    )}
                    {a && a.mime.startsWith('audio/') && (
                      <AudioBubble attachment={a} mine={mine} c={c} t={t} />
                    )}
                    {a && !a.mime.startsWith('image/') && !a.mime.startsWith('audio/') && (
                      <Pressable
                        onPress={() => Linking.openURL(fileUrl(a.url)).catch(() => undefined)}
                        style={{ marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: mine ? 'rgba(0,0,0,0.12)' : c.soft }}
                      >
                        <Text style={{ color: mine ? c.onAccent : c.accent, fontWeight: '700' }}>📎 {a.name}</Text>
                      </Pressable>
                    )}
                  </>
                )}
                <Text style={{ color: mine ? c.onAccent : c.muted, fontSize: 10, opacity: 0.75, marginTop: 3, alignSelf: 'flex-end' }}>
                  {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {mine && message.readBy.length > 1 ? ' ✓✓' : ''}
                </Text>
              </Pressable>
              {!message.deleted && message.reactions.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                  {message.reactions.map((r) => (
                    <Pressable
                      key={r.emoji}
                      onPress={() => react(message, r.emoji)}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 12,
                        backgroundColor: r.userIds.includes(user.id) ? c.accent : c.card,
                      }}
                    >
                      <Text style={{ color: r.userIds.includes(user.id) ? c.onAccent : c.text, fontSize: 12 }}>
                        {r.emoji} {r.userIds.length}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.composer, { backgroundColor: c.surface, borderColor: c.line }]}>
        {replying && (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6, paddingHorizontal: 8 }}>
            <Text style={{ color: c.accent, fontSize: 11, flex: 1 }} numberOfLines={1}>
              {t('chat.replyingTo')} {nameFor(replying.senderId)}: {replying.body || replying.attachment?.name || t('chat.file')}
            </Text>
            <Pressable onPress={() => setReplying(null)}>
              <Text style={{ color: c.muted }}>✕</Text>
            </Pressable>
          </View>
        )}
        {chat.type === 'channel' && !canPost && (
          <Text style={{ color: c.muted, fontSize: 11, marginBottom: 6 }}>{t('channels.onlyOwner')}</Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          {canPost && (
            <>
              <Pressable onPress={pickImage} disabled={busy} style={[styles.iconButton, { backgroundColor: c.card }]}>
                <Text style={{ fontSize: 17 }}>🖼</Text>
              </Pressable>
              <Pressable onPress={pickFile} disabled={busy} style={[styles.iconButton, { backgroundColor: c.card }]}>
                <Text style={{ fontSize: 17 }}>📎</Text>
              </Pressable>
              <Pressable
                onPress={toggleRecord}
                disabled={busy}
                style={[styles.iconButton, { backgroundColor: recording ? c.accent : c.card }]}
              >
                <Text style={{ fontSize: 17, color: recording ? c.onAccent : c.text }}>
                  {recording ? '⏹' : '🎙'}
                </Text>
              </Pressable>
            </>
          )}
          <TextInput
            value={text}
            onChangeText={setText}
            editable={canPost && !busy}
            placeholder={canPost ? t('chat.type') : t('channels.onlyOwner')}
            placeholderTextColor={c.muted}
            style={{ flex: 1, color: c.text, backgroundColor: c.card, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 10, maxHeight: 100 }}
            multiline
          />
          {canPost && (
            <Pressable
              onPress={() => send()}
              disabled={!text.trim() || busy}
              style={[styles.send, { backgroundColor: c.accent, opacity: text.trim() && !busy ? 1 : 0.4 }]}
            >
              <Text style={{ color: c.onAccent, fontWeight: '700' }}>{t('chat.send')}</Text>
            </Pressable>
          )}
        </View>
        {recording && <Text style={{ color: c.accent, fontSize: 11, textAlign: 'center', marginTop: 4 }}>
          🔴 {Math.floor(recState.durationMillis / 1000)}s · {t('chat.stop')}
        </Text>}
      </View>
    </View>
  );
}

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const c = useTheme();
  const lang = useApp((s) => s.lang);
  const user = useApp((s) => s.user);
  const accent = useApp((s) => s.accent);
  const theme = useApp((s) => s.theme);
  const apiUrl = useApp((s) => s.apiUrl);
  const notificationsEnabled = useApp((s) => s.notificationsEnabled);
  const setLang = useApp((s) => s.setLang);
  const setAccent = useApp((s) => s.setAccent);
  const setTheme = useApp((s) => s.setTheme);
  const setApiUrl = useApp((s) => s.setApiUrl);
  const setNotificationsEnabled = useApp((s) => s.setNotificationsEnabled);
  const setUser = useApp((s) => s.setUser);
  const logout = useApp((s) => s.logout);
  const t: T = (key) => translate(lang, key);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [url, setUrl] = useState(apiUrl);
  const [saved, setSaved] = useState(false);

  async function save() {
    try {
      const { user: updated } = await api.patchMe({ displayName, bio, accent, language: lang });
      setUser(updated);
      setApiUrl(url.trim());
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      Alert.alert(t('common.error'), err instanceof Error ? err.message : '');
    }
  }

  return (
    <ScrollView style={[styles.screen, { backgroundColor: c.bg }]} contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
      <View style={styles.rowBetween}>
        <Text style={[styles.h1, { color: c.accent }]}>{t('settings.title')}</Text>
        <Pressable onPress={onBack}><Text style={{ color: c.muted }}>✕</Text></Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, marginTop: 16 }]}>
        <Text style={[styles.h2, { color: c.accent }]}>{t('settings.profile')}</Text>
        <Field label={t('settings.displayName')} value={displayName} onChange={setDisplayName} colors={c} />
        <Field label={t('settings.bio')} value={bio} onChange={setBio} colors={c} />
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[styles.h2, { color: c.accent }]}>{t('settings.accent')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ACCENTS.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setAccent(item.value)}
              style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: item.value, alignItems: 'center', justifyContent: 'center' }}
            >
              {accent.toLowerCase() === item.value.toLowerCase() && <Text style={{ color: readableTextOn(item.value) }}>✓</Text>}
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[styles.h2, { color: c.accent }]}>{t('settings.language')}</Text>
        <View style={styles.langRow}>
          {LANGUAGES.map((item) => (
            <Pressable key={item.code} onPress={() => setLang(item.code)} style={[styles.langChip, { backgroundColor: lang === item.code ? c.accent : c.card }]}>
              <Text style={{ color: lang === item.code ? c.onAccent : c.muted, fontSize: 11, fontWeight: '700' }}>{item.native}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.langRow}>
          {(['light', 'dark'] as const).map((item) => (
            <Pressable key={item} onPress={() => setTheme(item)} style={[styles.langChip, { backgroundColor: theme === item ? c.accent : c.card }]}>
              <Text style={{ color: theme === item ? c.onAccent : c.muted, fontSize: 11, fontWeight: '700' }}>
                {item === 'light' ? t('settings.themeLight') : t('settings.themeDark')}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[styles.h2, { color: c.accent }]}>{t('settings.notifications')}</Text>
        <Text style={{ color: c.muted, marginBottom: 10, fontSize: 13 }}>{t('settings.notificationsHint')}</Text>
        <Button
          color={notificationsEnabled ? c.accent : c.line}
          textColor={notificationsEnabled ? c.onAccent : c.text}
          onPress={() => setNotificationsEnabled(!notificationsEnabled)}
        >
          {notificationsEnabled ? t('settings.notificationsOn') : t('settings.notificationsOff')}
        </Button>
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[styles.h2, { color: c.accent }]}>Server</Text>
        <Field label="API URL" value={url} onChange={setUrl} placeholder="http://192.168.1.5:4000" colors={c} />
        <Text style={{ color: c.muted, fontSize: 11 }}>استخدم IP السيرفر على نفس الشبكة للـ APK.</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        <Button color={c.accent} textColor={c.onAccent} onPress={save}>{saved ? t('settings.saved') : t('settings.save')}</Button>
        <Button color={c.line} textColor={c.text} onPress={logout} outline>{t('nav.logout')}</Button>
      </View>
      <Text style={{ color: c.muted, textAlign: 'center', marginTop: 18, fontSize: 11 }}>ASHOSSEND · 🕸️ · {lang.toUpperCase()}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 16, fontWeight: '800' },
  h1: { fontSize: 30, fontWeight: '800', textAlign: 'center' },
  h2: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 },
  search: { marginHorizontal: 16, marginVertical: 12, borderRadius: 12, paddingHorizontal: 14 },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 12, marginBottom: 8, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTitle: { fontWeight: '700', fontSize: 15 },
  badge: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  groupAvatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  fab: { position: 'absolute', bottom: 24, end: 20, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  iconButton: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 14 },
  langChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1 },
  send: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
});
