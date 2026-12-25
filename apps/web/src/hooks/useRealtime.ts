import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Message, Presence } from '@ashossend/shared';
import { api } from '../lib/api';
import { useApp } from '../store';

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

function refreshChats(): void {
  api
    .chats()
    .then(({ chats }) => useApp.getState().setChats(chats))
    .catch(() => undefined);
}

export function useRealtime(token: string | null): void {
  useEffect(() => {
    if (!token) return;

    const instance = io({ auth: { token }, path: '/socket.io', transports: ['websocket', 'polling'] });
    socket = instance;

    instance.on('connect', () => {
      const chatId = useApp.getState().activeChatId;
      if (chatId) instance.emit('chat:join', chatId);
    });

    instance.on('message:new', (message: Message) => {
      const state = useApp.getState();
      if (message.chatId === state.activeChatId) {
        state.addMessage(message);
        api.markRead(message.chatId).catch(() => undefined);
      }

      const mine = message.senderId === state.user?.id;
      const shouldNotify =
        !mine &&
        state.notificationsEnabled &&
        (message.chatId !== state.activeChatId || document.hidden);
      if (shouldNotify) {
        navigator.vibrate?.(120);
      }
      if (shouldNotify && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const chat = state.chats.find((c) => c.id === message.chatId);
        const title = chat?.title ?? 'ASHOSSEND';
        const body = message.deleted
          ? '—'
          : message.body || (message.attachment ? `📎 ${message.attachment.name}` : '');
        const n = new Notification(title, { body, icon: '/icons/icon-192.png', tag: message.chatId });
        n.onclick = () => {
          window.focus();
          useApp.getState().setActiveChat(message.chatId);
          n.close();
        };
      }
      refreshChats();
    });

    instance.on('message:read', (payload: { messageId: string; userId: string }) => {
      const state = useApp.getState();
      const current = state.messages.find((m) => m.id === payload.messageId);
      if (current && !current.readBy.includes(payload.userId)) {
        state.patchMessage({ ...current, readBy: [...current.readBy, payload.userId] });
      }
      refreshChats();
    });

    instance.on('presence:update', (payload: { userId: string; presence: Presence }) => {
      useApp.getState().setPresence(payload.userId, payload.presence);
    });

    instance.on('typing:update', (payload: { chatId: string; userId: string; typing: boolean }) => {
      useApp.getState().setTyping(payload.chatId, payload.userId, payload.typing);
    });

    instance.on('chat:new', refreshChats);

    return () => {
      instance.disconnect();
      if (socket === instance) socket = null;
    };
  }, [token]);
}
