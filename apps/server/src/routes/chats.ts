import { Router } from 'express';
import type { Attachment, Chat, ChatSummary, Message } from '@ashossend/shared';
import {
  db,
  getUser,
  getChatMembers,
  isMember,
  toChat,
  toMessage,
  type ChatRow,
  type MessageRow,
} from '../db.js';
import { randomId } from '../crypto.js';
import { wrap, requireAuth, type AuthedRequest } from '../middleware.js';
import { bodyObject, HttpError, hex, str } from '../validation.js';
import { emitToChat, emitToUsers } from '../realtime.js';

export const chatsRouter = Router();
chatsRouter.use(requireAuth);

function requireMembership(chatId: string, userId: string): ChatRow {
  if (!isMember(chatId, userId)) throw new HttpError(403, 'Not a member');
  const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId) as unknown as ChatRow | undefined;
  if (!row) throw new HttpError(404, 'Chat not found');
  return row;
}

function parseAttachment(value: unknown): Attachment | null {
  if (!value || typeof value !== 'object') return null;
  const a = value as Record<string, unknown>;
  if (typeof a.url !== 'string' || typeof a.name !== 'string' || typeof a.mime !== 'string') return null;
  if (!a.url.startsWith('/api/uploads/')) return null;
  return {
    url: a.url,
    name: a.name.slice(0, 180),
    mime: a.mime.slice(0, 120),
    size: typeof a.size === 'number' && Number.isFinite(a.size) ? Math.max(0, a.size) : 0,
  };
}

function summarize(row: ChatRow, viewerId: string): ChatSummary {
  const members = getChatMembers(row.id);
  const chat = toChat(row, members);
  const lastRow = db
    .prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(row.id) as unknown as MessageRow | undefined;
  const lastMessage = lastRow ? toMessage(lastRow) : null;

  const messageRows = db.prepare('SELECT read_by, sender_id FROM messages WHERE chat_id = ?').all(row.id) as {
    read_by: string;
    sender_id: string;
  }[];
  let unreadCount = 0;
  for (const m of messageRows) {
    if (m.sender_id === viewerId) continue;
    let readBy: string[] = [];
    try {
      const parsed: unknown = JSON.parse(m.read_by);
      if (Array.isArray(parsed)) readBy = parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      readBy = [];
    }
    if (!readBy.includes(viewerId)) unreadCount += 1;
  }

  let peer: ChatSummary['peer'] = null;
  let title = row.name || (row.type === 'channel' ? 'قناة' : 'محادثة');
  if (row.type === 'direct') {
    const peerId = members.find((id) => id !== viewerId);
    if (peerId) {
      const u = getUser(peerId);
      if (u) {
        peer = u;
        title = u.displayName;
      }
    }
  }

  return { ...chat, lastMessage, unreadCount, peer, title };
}

chatsRouter.get(
  '/',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const rows = db
      .prepare(
        `SELECT c.* FROM chats c JOIN chat_members cm ON cm.chat_id = c.id
         WHERE cm.user_id = ? ORDER BY c.created_at DESC`,
      )
      .all(me) as unknown as ChatRow[];
    const summaries = rows
      .map((row) => summarize(row, me))
      .sort((a, b) => {
        const ta = a.lastMessage?.createdAt ?? a.createdAt;
        const tb = b.lastMessage?.createdAt ?? b.createdAt;
        return tb.localeCompare(ta);
      });
    res.json({ chats: summaries });
  }),
);

chatsRouter.get(
  '/channels/discover',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const rows = db
      .prepare("SELECT * FROM chats WHERE type = 'channel' ORDER BY created_at DESC")
      .all() as unknown as ChatRow[];
    res.json({
      channels: rows.map((row) => ({
        ...summarize(row, me),
        joined: isMember(row.id, me),
        subscriberCount: getChatMembers(row.id).length,
      })),
    });
  }),
);

chatsRouter.post(
  '/direct',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const body = bodyObject(req.body);
    const peerId = str(body.peerId, 'peerId', 1, 64);
    const peer = getUser(peerId);
    if (!peer) throw new HttpError(404, 'User not found');
    if (peerId === me) throw new HttpError(400, 'Cannot chat with yourself');

    const existing = db
      .prepare(
        `SELECT c.* FROM chats c
         JOIN chat_members a ON a.chat_id = c.id AND a.user_id = ?
         JOIN chat_members b ON b.chat_id = c.id AND b.user_id = ?
         WHERE c.type = 'direct' LIMIT 1`,
      )
      .get(me, peerId) as unknown as ChatRow | undefined;
    if (existing) {
      res.json({ chat: summarize(existing, me), created: false });
      return;
    }

    const id = randomId('c_');
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO chats (id, type, name, description, avatar_color, created_by, created_at)
       VALUES (?, 'direct', '', '', ?, ?, ?)`,
    ).run(id, peer.avatarColor, me, now);
    db.prepare('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?), (?, ?)').run(id, me, id, peerId);
    const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(id) as unknown as ChatRow;
    const chat = toChat(row, [me, peerId]);
    emitToUsers([me, peerId], 'chat:new', chat);
    res.status(201).json({ chat: summarize(row, me), created: true });
  }),
);

chatsRouter.post(
  '/group',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const body = bodyObject(req.body);
    const name = str(body.name, 'name', 2, 60);
    const idsRaw = body.memberIds;
    if (!Array.isArray(idsRaw)) throw new HttpError(400, 'memberIds must be an array');
    const memberIds = Array.from(new Set(idsRaw.filter((x): x is string => typeof x === 'string' && x !== me)));
    if (memberIds.length < 1) throw new HttpError(400, 'Add at least one member');

    const id = randomId('c_');
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO chats (id, type, name, description, avatar_color, created_by, created_at)
       VALUES (?, 'group', ?, '', ?, ?, ?)`,
    ).run(id, name, '#D1495B', me, now);
    const insertMember = db.prepare('INSERT OR IGNORE INTO chat_members (chat_id, user_id) VALUES (?, ?)');
    for (const memberId of [me, ...memberIds]) insertMember.run(id, memberId);
    const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(id) as unknown as ChatRow;
    emitToUsers([me, ...memberIds], 'chat:new', toChat(row, [me, ...memberIds]));
    res.status(201).json({ chat: summarize(row, me), created: true });
  }),
);

chatsRouter.post(
  '/channel',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const body = bodyObject(req.body);
    const name = str(body.name, 'name', 2, 80);
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 300) : '';
    const color = hex(body.avatarColor, 'avatarColor', '#D1495B');
    const id = randomId('c_');
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO chats (id, type, name, description, avatar_color, created_by, created_at)
       VALUES (?, 'channel', ?, ?, ?, ?, ?)`,
    ).run(id, name, description, color, me, now);
    db.prepare('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)').run(id, me);
    const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(id) as unknown as ChatRow;
    emitToUsers(getChatMembers(id), 'chat:new', toChat(row, [me]));
    res.status(201).json({ chat: summarize(row, me), created: true });
  }),
);

chatsRouter.post(
  '/:id/join',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(req.params.id) as unknown as ChatRow | undefined;
    if (!row || row.type !== 'channel') throw new HttpError(404, 'Channel not found');
    db.prepare('INSERT OR IGNORE INTO chat_members (chat_id, user_id) VALUES (?, ?)').run(row.id, me);
    emitToUsers([me], 'chat:new', toChat(row, getChatMembers(row.id)));
    res.json({ chat: summarize(row, me) });
  }),
);

chatsRouter.post(
  '/:id/leave',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const row = requireMembership(req.params.id, me);
    if (row.type !== 'channel') throw new HttpError(400, 'Only channels can be left');
    if (row.created_by === me) throw new HttpError(400, 'Owner cannot leave own channel');
    db.prepare('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?').run(row.id, me);
    res.json({ ok: true });
  }),
);

chatsRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const row = requireMembership(req.params.id, me);
    const memberIds = getChatMembers(row.id);
    const members = memberIds
      .map((id) => getUser(id))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
    res.json({ chat: { ...toChat(row, memberIds), members } });
  }),
);

chatsRouter.get(
  '/:id/messages',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    requireMembership(req.params.id, me);
    const limit = Math.min(Math.max(Number(req.query.limit ?? 50) || 50, 1), 100);
    const before = typeof req.query.before === 'string' ? req.query.before : '';
    const rows = before
      ? (db
          .prepare(
            'SELECT * FROM messages WHERE chat_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?',
          )
          .all(req.params.id, before, limit) as unknown as MessageRow[])
      : (db
          .prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?')
          .all(req.params.id, limit) as unknown as MessageRow[]);
    const messages: Message[] = rows.reverse().map(toMessage);
    res.json({ messages });
  }),
);

// بحث متقدم داخل محادثة: نص، مرسل، ونطاق زمني
chatsRouter.get(
  '/:id/search',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    requireMembership(req.params.id, me);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 200) : '';
    const senderId = typeof req.query.senderId === 'string' ? req.query.senderId : '';
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const limit = Math.min(Math.max(Number(req.query.limit ?? 80) || 80, 1), 150);

    const conditions = ['chat_id = ?', 'deleted = 0'];
    const params: (string | number)[] = [req.params.id];
    if (q) {
      conditions.push('(body LIKE ? COLLATE NOCASE OR attachment LIKE ? COLLATE NOCASE)');
      params.push(`%${q}%`, `%${q}%`);
    }
    if (senderId) {
      conditions.push('sender_id = ?');
      params.push(senderId);
    }
    if (from) {
      conditions.push('created_at >= ?');
      params.push(from);
    }
    if (to) {
      conditions.push('created_at <= ?');
      params.push(to);
    }
    params.push(limit);
    const rows = db
      .prepare(
        `SELECT * FROM messages WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT ?`,
      )
      .all(...params) as unknown as MessageRow[];
    res.json({ messages: rows.map(toMessage) });
  }),
);

chatsRouter.post(
  '/:id/messages',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const chat = requireMembership(req.params.id, me);
    if (chat.type === 'channel' && chat.created_by !== me) {
      throw new HttpError(403, 'Only the channel owner can post');
    }
    const body = bodyObject(req.body);
    const text = typeof body.body === 'string' ? body.body.trim().slice(0, 4000) : '';
    const attachment = parseAttachment(body.attachment);
    if (!text && !attachment) throw new HttpError(400, 'Message cannot be empty');

    let replyToId: string | null = null;
    if (typeof body.replyToId === 'string' && body.replyToId) {
      const target = db
        .prepare('SELECT id FROM messages WHERE id = ? AND chat_id = ?')
        .get(body.replyToId, req.params.id) as { id: string } | undefined;
      if (target) replyToId = target.id;
    }

    const id = randomId('m_');
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO messages
       (id, chat_id, sender_id, body, kind, attachment, reply_to_id, created_at, edited_at, deleted, read_by)
       VALUES (?, ?, ?, ?, 'text', ?, ?, ?, NULL, 0, ?)`,
    ).run(
      id,
      req.params.id,
      me,
      text,
      attachment ? JSON.stringify(attachment) : null,
      replyToId,
      now,
      JSON.stringify([me]),
    );
    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as unknown as MessageRow;
    const message = toMessage(row);
    emitToChat(req.params.id, 'message:new', message);
    res.status(201).json({ message });
  }),
);

chatsRouter.post(
  '/:id/read',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    requireMembership(req.params.id, me);
    const rows = db
      .prepare('SELECT * FROM messages WHERE chat_id = ?')
      .all(req.params.id) as unknown as MessageRow[];
    const updated: string[] = [];
    for (const row of rows) {
      let readBy: string[] = [];
      try {
        const parsed: unknown = JSON.parse(row.read_by);
        if (Array.isArray(parsed)) readBy = parsed.filter((x): x is string => typeof x === 'string');
      } catch {
        readBy = [];
      }
      if (readBy.includes(me) || row.sender_id === me) continue;
      readBy.push(me);
      db.prepare('UPDATE messages SET read_by = ? WHERE id = ?').run(JSON.stringify(readBy), row.id);
      updated.push(row.id);
    }
    for (const messageId of updated) {
      emitToChat(req.params.id, 'message:read', { chatId: req.params.id, messageId, userId: me });
    }
    res.json({ updated: updated.length });
  }),
);
