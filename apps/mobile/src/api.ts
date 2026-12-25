import type { Attachment, AuthResponse, ChatSummary, Language, Message, User } from '@ashossend/shared';
// في Expo SDK 54 الدوال القديمة ترمي خطأ عند استيرادها من "expo-file-system" مباشرة
import { readAsStringAsync } from 'expo-file-system/legacy';

let baseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000';
let tokenProvider: () => string | null = () => null;

export function configureApi(url: string, provider: () => string | null): void {
  if (url.trim()) baseUrl = url.trim().replace(/\/$/, '');
  tokenProvider = provider;
}

export function getApiUrl(): string {
  return baseUrl;
}

export function fileUrl(path: string): string {
  return path.startsWith('http') ? path : `${baseUrl}${path}`;
}

async function request<T>(path: string, options: { method?: string; body?: unknown; anonymous?: boolean } = {}): Promise<T> {
  const token = options.anonymous ? null : tokenProvider();
  const response = await fetch(`${baseUrl}/api${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  register: (username: string, password: string, displayName: string, language: Language) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: { username, password, displayName, language }, anonymous: true }),
  login: (username: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { username, password }, anonymous: true }),
  me: () => request<{ user: User }>('/auth/me'),
  patchMe: (patch: { displayName?: string; bio?: string; avatarColor?: string; accent?: string; language?: Language }) =>
    request<{ user: User }>('/users/me', { method: 'PATCH', body: patch }),
  searchUsers: (q: string) => request<{ users: User[] }>(`/users/search?q=${encodeURIComponent(q)}`),
  contacts: () => request<{ contacts: User[] }>('/contacts'),
  addContact: (username: string) => request<{ contact: User }>('/contacts', { method: 'POST', body: { username } }),
  chats: () => request<{ chats: ChatSummary[] }>('/chats'),
  createDirect: (peerId: string) => request<{ chat: ChatSummary }>('/chats/direct', { method: 'POST', body: { peerId } }),
  createGroup: (name: string, memberIds: string[]) => request<{ chat: ChatSummary }>('/chats/group', { method: 'POST', body: { name, memberIds } }),
  createChannel: (name: string, description: string) =>
    request<{ chat: ChatSummary }>('/chats/channel', { method: 'POST', body: { name, description } }),
  discoverChannels: () =>
    request<{ channels: (ChatSummary & { joined: boolean; subscriberCount: number })[] }>('/chats/channels/discover'),
  joinChannel: (chatId: string) => request<{ chat: ChatSummary }>(`/chats/${chatId}/join`, { method: 'POST' }),
  messages: (chatId: string) => request<{ messages: Message[] }>(`/chats/${chatId}/messages?limit=60`),
  searchMessages: (chatId: string, params: { q?: string; senderId?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) q.set(key, value);
    return request<{ messages: Message[] }>(`/chats/${chatId}/search?${q.toString()}`);
  },
  sendMessage: (
    chatId: string,
    body: string,
    extra?: { attachment?: Attachment | null; replyToId?: string | null },
  ) => request<{ message: Message }>(`/chats/${chatId}/messages`, { method: 'POST', body: { body, ...extra } }),
  deleteMessage: (id: string) => request<{ message: Message }>(`/messages/${id}`, { method: 'DELETE' }),
  react: (id: string, emoji: string) =>
    request<{ message: Message }>(`/messages/${id}/reactions`, { method: 'POST', body: { emoji } }),
  markRead: (chatId: string) => request<{ updated: number }>(`/chats/${chatId}/read`, { method: 'POST' }),

  // قراءة الملف المحلي كـ base64 ثم إرساله للخادم (لا حاجة حزم رفع إضافية)
  upload: async (uri: string, name: string, mime: string): Promise<Attachment> => {
    const data = await readAsStringAsync(uri, { encoding: 'base64' });
    const result = await request<{ attachment: Attachment }>('/uploads', {
      method: 'POST',
      body: { name, mime, data },
    });
    return result.attachment;
  },
};
