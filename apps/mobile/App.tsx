import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ToastAndroid, Vibration, View } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import type { Message, Presence } from '@ashossend/shared';
import { api, configureApi } from './src/api';
import { useApp } from './src/store';
import { palette } from './src/ui';
import { AuthScreen, ChatScreen, ChatsScreen, ContactsScreen, SettingsScreen } from './src/screens';

type Screen = 'auth' | 'chats' | 'contacts' | 'chat' | 'settings';
let socket: Socket | null = null;

export default function App() {
  const token = useApp((s) => s.token);
  const apiUrl = useApp((s) => s.apiUrl);
  const accent = useApp((s) => s.accent);
  const theme = useApp((s) => s.theme);
  const activeChatId = useApp((s) => s.activeChatId);
  const [screen, setScreen] = useState<Screen>(token ? 'chats' : 'auth');
  const colors = palette(accent, theme);

  useEffect(() => {
    configureApi(apiUrl, () => useApp.getState().token);
  }, [apiUrl]);

  useEffect(() => {
    setScreen(token ? 'chats' : 'auth');
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([api.me(), api.chats(), api.contacts()])
      .then(([me, chats, contacts]) => {
        if (cancelled) return;
        const state = useApp.getState();
        state.setUser(me.user);
        state.setChats(chats.chats);
        state.setContacts(contacts.contacts);
        for (const chat of chats.chats) if (chat.peer) state.setPresence(chat.peer.id, chat.peer.presence);
        for (const contact of contacts.contacts) state.setPresence(contact.id, contact.presence);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const instance = io(apiUrl, { auth: { token }, transports: ['websocket', 'polling'] });
    socket = instance;

    instance.on('connect', () => {
      const id = useApp.getState().activeChatId;
      if (id) instance.emit('chat:join', id);
    });
    instance.on('message:new', (message: Message) => {
      const state = useApp.getState();
      const mine = message.senderId === state.user?.id;
      if (message.chatId === state.activeChatId) {
        state.addMessage(message);
        api.markRead(message.chatId).catch(() => undefined);
      } else if (!mine && state.notificationsEnabled) {
        Vibration.vibrate(120);
        const chat = state.chats.find((c) => c.id === message.chatId);
        const preview = message.deleted
          ? '—'
          : message.body || (message.attachment ? `📎 ${message.attachment.name}` : '');
        ToastAndroid.show(`${chat?.title ?? 'ASHOSSEND'}: ${preview}`, ToastAndroid.SHORT);
      }
      api.chats().then(({ chats }) => useApp.getState().setChats(chats)).catch(() => undefined);
    });
    instance.on('message:read', (payload: { messageId: string; userId: string }) => {
      const state = useApp.getState();
      const current = state.messages.find((m) => m.id === payload.messageId);
      if (current && !current.readBy.includes(payload.userId)) {
        state.patchMessage({ ...current, readBy: [...current.readBy, payload.userId] });
      }
    });
    instance.on('presence:update', (payload: { userId: string; presence: Presence }) => {
      useApp.getState().setPresence(payload.userId, payload.presence);
    });
    instance.on('typing:update', (payload: { chatId: string; userId: string; typing: boolean }) => {
      useApp.getState().setTyping(payload.chatId, payload.userId, payload.typing);
    });
    instance.on('chat:new', () => {
      api.chats().then(({ chats }) => useApp.getState().setChats(chats)).catch(() => undefined);
    });

    return () => { instance.disconnect(); if (socket === instance) socket = null; };
  }, [token, apiUrl]);

  useEffect(() => {
    if (!activeChatId || !token) return;
    socket?.emit('chat:join', activeChatId);
    const state = useApp.getState();
    state.setMessages([]);
    api.messages(activeChatId).then(({ messages }) => useApp.getState().setMessages(messages)).catch(() => undefined);
    api.markRead(activeChatId).catch(() => undefined);
  }, [activeChatId, token]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {screen === 'auth' && <AuthScreen />}
      {screen === 'chats' && (
        <ChatsScreen
          onOpenChat={() => setScreen('chat')}
          onContacts={() => setScreen('contacts')}
          onSettings={() => setScreen('settings')}
        />
      )}
      {screen === 'contacts' && <ContactsScreen onOpenChat={() => setScreen('chat')} onChats={() => setScreen('chats')} />}
      {screen === 'chat' && <ChatScreen onBack={() => setScreen('chats')} />}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('chats')} />}
    </View>
  );
}
