import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_ACCENT, type ChatSummary, type Language, type Message, type Presence, type User } from '@ashossend/shared';
import { storeToken } from './lib/api';

type Theme = 'light' | 'dark';

interface AppState {
  token: string | null;
  user: User | null;
  lang: Language;
  accent: string;
  theme: Theme;
  chats: ChatSummary[];
  contacts: User[];
  activeChatId: string | null;
  messages: Message[];
  typing: Record<string, boolean>;
  presence: Record<string, Presence>;
  notificationsEnabled: boolean;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
  setUser: (user: User) => void;
  setLang: (lang: Language) => void;
  setAccent: (accent: string) => void;
  setTheme: (theme: Theme) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setChats: (chats: ChatSummary[]) => void;
  upsertChat: (chat: ChatSummary) => void;
  setContacts: (contacts: User[]) => void;
  addContact: (contact: User) => void;
  removeContact: (id: string) => void;
  setActiveChat: (id: string | null) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  patchMessage: (message: Message) => void;
  setTyping: (chatId: string, userId: string, typing: boolean) => void;
  setPresence: (userId: string, presence: Presence) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      lang: 'ar',
      accent: DEFAULT_ACCENT,
      theme: 'light',
      chats: [],
      contacts: [],
      activeChatId: null,
      messages: [],
      typing: {},
      presence: {},
      notificationsEnabled: true,

      setAuth: (token, user) => {
        storeToken(token);
        set({ token, user, lang: user.language, accent: user.accent });
      },
      logout: () => {
        storeToken(null);
        set({
          token: null,
          user: null,
          chats: [],
          contacts: [],
          activeChatId: null,
          messages: [],
          typing: {},
        });
      },
      setUser: (user) => {
        set({ user, lang: user.language, accent: user.accent });
      },
      setLang: (lang) => set({ lang }),
      setAccent: (accent) => set({ accent }),
      setTheme: (theme) => set({ theme }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      setChats: (chats) => set({ chats }),
      upsertChat: (chat) =>
        set((state) => {
          const others = state.chats.filter((c) => c.id !== chat.id);
          return { chats: [chat, ...others] };
        }),
      setContacts: (contacts) => set({ contacts }),
      addContact: (contact) =>
        set((state) => ({ contacts: state.contacts.some((c) => c.id === contact.id) ? state.contacts : [...state.contacts, contact] })),
      removeContact: (id) => set((state) => ({ contacts: state.contacts.filter((c) => c.id !== id) })),
      setActiveChat: (activeChatId) => set({ activeChatId, messages: [], typing: {} }),
      setMessages: (messages) => set({ messages }),
      addMessage: (message) =>
        set((state) => ({
          messages: state.messages.some((m) => m.id === message.id)
            ? state.messages.map((m) => (m.id === message.id ? message : m))
            : [...state.messages, message],
        })),
      patchMessage: (message) =>
        set((state) => ({ messages: state.messages.map((m) => (m.id === message.id ? message : m)) })),
      setTyping: (chatId, userId, typing) =>
        set((state) => ({ typing: { ...state.typing, [`${chatId}:${userId}`]: typing } })),
      setPresence: (userId, presence) =>
        set((state) => ({ presence: { ...state.presence, [userId]: presence } })),
    }),
    {
      name: 'ashossend.app',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        lang: state.lang,
        accent: state.accent,
        theme: state.theme,
        notificationsEnabled: state.notificationsEnabled,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) storeToken(state.token);
      },
    },
  ),
);
