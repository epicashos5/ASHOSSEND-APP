export type Language = 'ar' | 'en' | 'fr' | 'es';
export type Presence = 'online' | 'away' | 'offline';
export type ChatType = 'direct' | 'group' | 'channel';
export type MessageKind = 'text' | 'system';

// مدة «الهمس المؤقت» بالثواني (بصمة أشوسيند)
export const WHISPER_TTLS = [30, 300, 3600] as const;
export type WhisperTtl = (typeof WHISPER_TTLS)[number];

export interface User {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  presence: Presence;
  language: Language;
  accent: string;
  createdAt: string;
}

export interface PublicUser extends User {
  passwordHash?: never;
}

export interface Attachment {
  name: string;
  mime: string;
  size: number;
  url: string;
}

export interface Reaction {
  emoji: string;
  userIds: string[];
}

export interface Chat {
  id: string;
  type: ChatType;
  name: string;
  description: string;
  avatarColor: string;
  members: string[];
  createdBy: string;
  createdAt: string;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  body: string;
  kind: MessageKind;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  readBy: string[];
  attachment: Attachment | null;
  replyToId: string | null;
  reactions: Reaction[];
  // مؤجّل: ميزة «الهمس المؤقت» غير منفذة بعد (لا عمود في القاعدة ولا واجهة)
  whisperExpiresAt?: string | null;
}

export interface ChatSummary extends Chat {
  lastMessage: Message | null;
  unreadCount: number;
  peer: User | null;
  title: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ServerEvents {
  'message:new': (message: Message) => void;
  'message:read': (payload: { chatId: string; messageId: string; userId: string }) => void;
  'presence:update': (payload: { userId: string; presence: Presence }) => void;
  'typing:update': (payload: { chatId: string; userId: string; typing: boolean }) => void;
  'chat:new': (chat: Chat) => void;
  'message:expired': (payload: { chatId: string; messageId: string }) => void;
}
