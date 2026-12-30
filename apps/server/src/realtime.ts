import type { Server as HttpServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { verifyToken } from './crypto.js';
import { isAllowedOrigin } from './config.js';
import { getUser, isMember, toMessage, db, type MessageRow } from './db.js';
import type { Message, Presence } from '@ashossend/shared';

let io: SocketServer | null = null;
const socketsByUser = new Map<string, Set<string>>();
const typingTimers = new Map<string, NodeJS.Timeout>();

export function setupRealtime(server: HttpServer): SocketServer {
  io = new SocketServer(server, {
    cors: { origin: (origin, cb) => cb(null, isAllowedOrigin(origin)), credentials: true },
  });

  io.use((socket, next) => {
    const token = (socket.handshake.auth as { token?: string }).token;
    const userId = token ? verifyToken(token) : null;
    if (!userId || !getUser(userId)) {
      next(new Error('Unauthorized'));
      return;
    }
    socket.data.userId = userId;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    const set = socketsByUser.get(userId) ?? new Set<string>();
    set.add(socket.id);
    socketsByUser.set(userId, set);
    socket.join(`user:${userId}`);
    setPresence(userId, 'online');

    for (const chatId of getUserChatIds(userId)) socket.join(`chat:${chatId}`);

    socket.on('chat:join', (chatId: string) => {
      if (typeof chatId === 'string' && isMember(chatId, userId)) socket.join(`chat:${chatId}`);
    });

    socket.on('typing', (payload: { chatId?: string; typing?: boolean }) => {
      const chatId = payload?.chatId;
      if (typeof chatId !== 'string' || !isMember(chatId, userId)) return;
      const key = `${chatId}:${userId}`;
      const existing = typingTimers.get(key);
      if (existing) clearTimeout(existing);
      if (payload.typing) {
        socket.to(`chat:${chatId}`).emit('typing:update', { chatId, userId, typing: true });
        typingTimers.set(
          key,
          setTimeout(() => {
            typingTimers.delete(key);
            io?.to(`chat:${chatId}`).emit('typing:update', { chatId, userId, typing: false });
          }, 2500),
        );
      } else {
        io?.to(`chat:${chatId}`).emit('typing:update', { chatId, userId, typing: false });
      }
    });

    socket.on('message:read', (payload: { chatId?: string; messageId?: string }) => {
      const { chatId, messageId } = payload ?? {};
      if (typeof chatId !== 'string' || typeof messageId !== 'string') return;
      if (!isMember(chatId, userId)) return;
      markRead(messageId, userId);
      io?.to(`chat:${chatId}`).emit('message:read', { chatId, messageId, userId });
    });

    socket.on('disconnect', () => {
      const current = socketsByUser.get(userId);
      current?.delete(socket.id);
      if (!current || current.size === 0) {
        socketsByUser.delete(userId);
        setPresence(userId, 'offline');
      }
    });
  });

  return io;
}

function getUserChatIds(userId: string): string[] {
  const rows = db.prepare('SELECT chat_id FROM chat_members WHERE user_id = ?').all(userId) as {
    chat_id: string;
  }[];
  return rows.map((r) => r.chat_id);
}

function setPresence(userId: string, presence: Presence): void {
  db.prepare('UPDATE users SET presence = ? WHERE id = ?').run(presence, userId);
  io?.emit('presence:update', { userId, presence });
}

function markRead(messageId: string, userId: string): void {
  const row = db.prepare('SELECT read_by FROM messages WHERE id = ?').get(messageId) as
    | { read_by: string }
    | undefined;
  if (!row) return;
  let readBy: string[] = [];
  try {
    const parsed: unknown = JSON.parse(row.read_by);
    if (Array.isArray(parsed)) readBy = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    readBy = [];
  }
  if (readBy.includes(userId)) return;
  readBy.push(userId);
  db.prepare('UPDATE messages SET read_by = ? WHERE id = ?').run(JSON.stringify(readBy), messageId);
}

export function chatRoom(chatId: string): string {
  return `chat:${chatId}`;
}

export function emitToChat(chatId: string, event: string, payload: unknown): void {
  io?.to(chatRoom(chatId)).emit(event, payload);
}

export function emitToUsers(userIds: string[], event: string, payload: unknown): void {
  for (const id of userIds) io?.to(`user:${id}`).emit(event, payload);
}

export function emitPresence(userId: string, presence: Presence): void {
  setPresence(userId, presence);
}

export function messageFromRow(row: MessageRow): Message {
  return toMessage(row);
}
