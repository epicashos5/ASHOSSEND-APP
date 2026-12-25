import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import type { Attachment, Chat, Message, Presence, Reaction, User } from '@ashossend/shared';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
export const UPLOAD_DIR = path.join(path.dirname(config.dbPath), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name  TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_color  TEXT NOT NULL DEFAULT '#D1495B',
    bio           TEXT NOT NULL DEFAULT '',
    presence      TEXT NOT NULL DEFAULT 'offline',
    language      TEXT NOT NULL DEFAULT 'ar',
    accent        TEXT NOT NULL DEFAULT '#D1495B',
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contacts (
    user_id    TEXT NOT NULL,
    peer_id    TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, peer_id)
  );

  CREATE TABLE IF NOT EXISTS chats (
    id           TEXT PRIMARY KEY,
    type         TEXT NOT NULL,
    name         TEXT NOT NULL DEFAULT '',
    description  TEXT NOT NULL DEFAULT '',
    avatar_color TEXT NOT NULL DEFAULT '#D1495B',
    created_by   TEXT NOT NULL,
    created_at   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_members (
    chat_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY (chat_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id          TEXT PRIMARY KEY,
    chat_id     TEXT NOT NULL,
    sender_id   TEXT NOT NULL,
    body        TEXT NOT NULL,
    kind        TEXT NOT NULL DEFAULT 'text',
    attachment  TEXT,
    reply_to_id TEXT,
    created_at  TEXT NOT NULL,
    edited_at   TEXT,
    deleted     INTEGER NOT NULL DEFAULT 0,
    read_by     TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS reactions (
    message_id TEXT NOT NULL,
    user_id    TEXT NOT NULL,
    emoji      TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (message_id, user_id, emoji)
  );

  CREATE TABLE IF NOT EXISTS uploads (
    id         TEXT PRIMARY KEY,
    owner_id   TEXT NOT NULL,
    access_key TEXT NOT NULL,
    name       TEXT NOT NULL,
    mime       TEXT NOT NULL,
    size       INTEGER NOT NULL,
    file_name  TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_members_user ON chat_members(user_id);
  CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);
  CREATE INDEX IF NOT EXISTS idx_reactions_message ON reactions(message_id);
`);

// ترحيل آمن للقواعد القديمة: نضيف الأعمدة الناقصة فقط دون حذف أي بيانات
function addColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
addColumn('chats', 'description', "TEXT NOT NULL DEFAULT ''");
addColumn('messages', 'attachment', 'TEXT');
addColumn('messages', 'reply_to_id', 'TEXT');

export interface UserRow {
  id: string;
  username: string;
  display_name: string;
  avatar_color: string;
  bio: string;
  presence: string;
  language: string;
  accent: string;
  created_at: string;
}

export interface ChatRow {
  id: string;
  type: string;
  name: string;
  description: string;
  avatar_color: string;
  created_by: string;
  created_at: string;
}

export interface MessageRow {
  id: string;
  chat_id: string;
  sender_id: string;
  body: string;
  kind: string;
  attachment: string | null;
  reply_to_id: string | null;
  created_at: string;
  edited_at: string | null;
  deleted: number;
  read_by: string;
}

export interface UploadRow {
  id: string;
  owner_id: string;
  access_key: string;
  name: string;
  mime: string;
  size: number;
  file_name: string;
  created_at: string;
}

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarColor: row.avatar_color,
    bio: row.bio,
    presence: row.presence as Presence,
    language: row.language as User['language'],
    accent: row.accent,
    createdAt: row.created_at,
  };
}

export function toChat(row: ChatRow, memberIds: string[]): Chat {
  return {
    id: row.id,
    type: row.type as Chat['type'],
    name: row.name,
    description: row.description ?? '',
    avatarColor: row.avatar_color,
    members: memberIds,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export function getReactions(messageId: string): Reaction[] {
  const rows = db
    .prepare('SELECT emoji, user_id FROM reactions WHERE message_id = ? ORDER BY created_at')
    .all(messageId) as { emoji: string; user_id: string }[];
  const byEmoji = new Map<string, string[]>();
  for (const row of rows) {
    const list = byEmoji.get(row.emoji) ?? [];
    list.push(row.user_id);
    byEmoji.set(row.emoji, list);
  }
  return Array.from(byEmoji, ([emoji, userIds]) => ({ emoji, userIds }));
}

export function toMessage(row: MessageRow): Message {
  let readBy: string[] = [];
  try {
    const parsed: unknown = JSON.parse(row.read_by);
    if (Array.isArray(parsed)) readBy = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    readBy = [];
  }
  let attachment: Attachment | null = null;
  if (row.attachment && !row.deleted) {
    try {
      const parsed: unknown = JSON.parse(row.attachment);
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof (parsed as Attachment).url === 'string' &&
        typeof (parsed as Attachment).name === 'string'
      ) {
        attachment = parsed as Attachment;
      }
    } catch {
      attachment = null;
    }
  }
  return {
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    body: row.deleted ? '' : row.body,
    kind: row.kind as Message['kind'],
    createdAt: row.created_at,
    editedAt: row.edited_at,
    deleted: Boolean(row.deleted),
    readBy,
    attachment,
    replyToId: row.reply_to_id ?? null,
    reactions: row.deleted ? [] : getReactions(row.id),
  };
}

export function getUser(id: string): User | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow | undefined;
  return row ? toUser(row) : null;
}

export function getUserByUsername(username: string): (User & { passwordHash: string }) | null {
  const row = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(username) as
    | (UserRow & { password_hash: string })
    | undefined;
  if (!row) return null;
  return { ...toUser(row), passwordHash: row.password_hash };
}

export function getChatMembers(chatId: string): string[] {
  const rows = db.prepare('SELECT user_id FROM chat_members WHERE chat_id = ?').all(chatId) as {
    user_id: string;
  }[];
  return rows.map((r) => r.user_id);
}

export function isMember(chatId: string, userId: string): boolean {
  return Boolean(
    db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId),
  );
}
