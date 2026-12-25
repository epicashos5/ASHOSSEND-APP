import type {
  Attachment,
  AuthResponse,
  Chat,
  ChatSummary,
  Language,
  Message,
  User,
} from '@ashossend/shared';

const TOKEN_KEY = 'ashossend.token';
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function storeToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token === undefined ? getStoredToken() : options.token;
  const response = await fetch(`${BASE}/api${path}`, {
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

export interface ProfilePatch {
  displayName?: string;
  bio?: string;
  avatarColor?: string;
  accent?: string;
  language?: Language;
}

export const api = {
  register: (input: { username: string; password: string; displayName?: string; language?: Language; accent?: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: input, token: null }),

  login: (username: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { username, password }, token: null }),

  me: () => request<{ user: User }>('/auth/me'),

  patchMe: (patch: ProfilePatch) => request<{ user: User }>('/users/me', { method: 'PATCH', body: patch }),

  searchUsers: (q: string) => request<{ users: User[] }>(`/users/search?q=${encodeURIComponent(q)}`),

  contacts: () => request<{ contacts: User[] }>('/contacts'),

  addContact: (username: string) =>
    request<{ contact: User }>('/contacts', { method: 'POST', body: { username } }),

  removeContact: (id: string) => request<void>(`/contacts/${id}`, { method: 'DELETE' }),

  chats: () => request<{ chats: ChatSummary[] }>('/chats'),

  createDirect: (peerId: string) =>
    request<{ chat: ChatSummary; created: boolean }>('/chats/direct', { method: 'POST', body: { peerId } }),

  createGroup: (name: string, memberIds: string[]) =>
    request<{ chat: ChatSummary }>('/chats/group', { method: 'POST', body: { name, memberIds } }),

  createChannel: (name: string, description: string) =>
    request<{ chat: ChatSummary }>('/chats/channel', { method: 'POST', body: { name, description } }),

  discoverChannels: () =>
    request<{ channels: (ChatSummary & { joined: boolean; subscriberCount: number })[] }>(
      '/chats/channels/discover',
    ),

  joinChannel: (chatId: string) =>
    request<{ chat: ChatSummary }>(`/chats/${chatId}/join`, { method: 'POST' }),

  leaveChannel: (chatId: string) =>
    request<{ ok: boolean }>(`/chats/${chatId}/leave`, { method: 'POST' }),

  messages: (chatId: string, limit = 60) =>
    request<{ messages: Message[] }>(`/chats/${chatId}/messages?limit=${limit}`),

  searchMessages: (
    chatId: string,
    params: { q?: string; senderId?: string; from?: string; to?: string },
  ) => {
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) q.set(key, value);
    return request<{ messages: Message[] }>(`/chats/${chatId}/search?${q.toString()}`);
  },

  sendMessage: (
    chatId: string,
    body: string,
    extra?: { attachment?: Attachment | null; replyToId?: string | null },
  ) =>
    request<{ message: Message }>(`/chats/${chatId}/messages`, {
      method: 'POST',
      body: { body, ...extra },
    }),

  editMessage: (id: string, body: string) =>
    request<{ message: Message }>(`/messages/${id}`, { method: 'PATCH', body: { body } }),

  deleteMessage: (id: string) => request<{ message: Message }>(`/messages/${id}`, { method: 'DELETE' }),

  react: (id: string, emoji: string) =>
    request<{ message: Message }>(`/messages/${id}/reactions`, { method: 'POST', body: { emoji } }),

  upload: (file: Blob & { name?: string }) =>
    new Promise<Attachment>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Read failed'));
      reader.onload = () => {
        const data = String(reader.result ?? '');
        request<{ attachment: Attachment }>('/uploads', {
          method: 'POST',
          body: {
            name: file.name || 'file',
            mime: file.type || 'application/octet-stream',
            data,
          },
        })
          .then((r) => resolve(r.attachment))
          .catch(reject);
      };
      reader.readAsDataURL(file);
    }),

  markRead: (chatId: string) => request<{ updated: number }>(`/chats/${chatId}/read`, { method: 'POST' }),

  chatDetail: (chatId: string) => request<{ chat: Chat & { members: User[] } }>(`/chats/${chatId}`),
};
