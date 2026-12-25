import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_ACCENT, type ChatSummary, type Language, type Message, type Presence, type User } from '@ashossend/shared';

type Theme = 'light' | 'dark';

interface State {
  token: string | null;
  user: User | null;
  lang: Language;
  accent: string;
  theme: Theme;
  apiUrl: string;
  chats: ChatSummary[];
  contacts: User[];
  messages: Message[];
  activeChatId: string | null;
  typing: Record<string, boolean>;
  presence: Record<string, Presence>;
  notificationsEnabled: boolean;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
  setUser: (user: User) => void;
  setLang: (lang: Language) => void;
  setAccent: (accent: string) => void;
  setTheme: (theme: Theme) => void;
  setApiUrl: (url: string) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setChats: (chats: ChatSummary[]) => void;
  setContacts: (contacts: User[]) => void;
  setActiveChat: (id: string | null) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  patchMessage: (message: Message) => void;
  setTyping: (chatId: string, userId: string, typing: boolean) => void;
  setPresence: (userId: string, presence: Presence) => void;
}

export const useApp = create<State>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      lang: 'ar',
      accent: DEFAULT_ACCENT,
      theme: 'light',
      apiUrl: 'http://10.0.2.2:4000',
      chats: [],
      contacts: [],
      messages: [],
      activeChatId: null,
      typing: {},
      presence: {},
      notificationsEnabled: true,
      setAuth: (token, user) => set({ token, user, lang: user.language, accent: user.accent }),
      logout: () => set({ token: null, user: null, chats: [], contacts: [], messages: [], activeChatId: null }),
      setUser: (user) => set({ user, lang: user.language, accent: user.accent }),
      setLang: (lang) => set({ lang }),
      setAccent: (accent) => set({ accent }),
      setTheme: (theme) => set({ theme }),
      setApiUrl: (apiUrl) => set({ apiUrl }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      setChats: (chats) => set({ chats }),
      setContacts: (contacts) => set({ contacts }),
      setActiveChat: (activeChatId) => set({ activeChatId, messages: [], typing: {} }),
      setMessages: (messages) => set({ messages }),
      addMessage: (message) =>
        set((s) => ({
          messages: s.messages.some((m) => m.id === message.id)
            ? s.messages.map((m) => (m.id === message.id ? message : m))
            : [...s.messages, message],
        })),
      patchMessage: (message) => set((s) => ({ messages: s.messages.map((m) => (m.id === message.id ? message : m)) })),
      setTyping: (chatId, userId, typing) => set((s) => ({ typing: { ...s.typing, [`${chatId}:${userId}`]: typing } })),
      setPresence: (userId, presence) => set((s) => ({ presence: { ...s.presence, [userId]: presence } })),
    }),
    {
      name: 'ashossend.mobile',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ token: s.token, user: s.user, lang: s.lang, accent: s.accent, theme: s.theme, apiUrl: s.apiUrl, notificationsEnabled: s.notificationsEnabled }),
    },
  ),
);
