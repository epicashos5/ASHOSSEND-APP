import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { db, isMember, toMessage, UPLOAD_DIR, type MessageRow } from '../db.js';
import { wrap, requireAuth, type AuthedRequest } from '../middleware.js';
import { bodyObject, HttpError, str } from '../validation.js';
import { emitToChat } from '../realtime.js';

export const messagesRouter = Router();
messagesRouter.use(requireAuth);

// عند حذف رسالة: نحذف الملف المرفق من القرص وسجلّه، حتى لا تبقى ملفات يتيمة (الخصوصية أولاً)
function removeAttachment(attachment: string | null, ownerId: string): void {
  if (!attachment) return;
  let url: string | undefined;
  try {
    url = (JSON.parse(attachment) as { url?: string }).url;
  } catch {
    return;
  }
  const match = /^\/api\/uploads\/([^/?#]+)/.exec(url ?? '');
  if (!match) return;
  const upload = db
    .prepare('SELECT id, file_name FROM uploads WHERE id = ? AND owner_id = ?')
    .get(match[1], ownerId) as { id: string; file_name: string } | undefined;
  if (!upload) return;
  db.prepare('DELETE FROM uploads WHERE id = ?').run(upload.id);
  try {
    fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(upload.file_name)));
  } catch {
    // الملف غير موجود أصلاً — لا مشكلة
  }
}

messagesRouter.patch(
  '/:id',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id) as unknown as MessageRow | undefined;
    if (!row) throw new HttpError(404, 'Message not found');
    if (row.sender_id !== me) throw new HttpError(403, 'Only the sender can edit');
    if (row.deleted) throw new HttpError(400, 'Deleted messages cannot be edited');
    const body = bodyObject(req.body);
    const text = str(body.body, 'body', 1, 4000);
    db.prepare('UPDATE messages SET body = ?, edited_at = ? WHERE id = ?').run(
      text,
      new Date().toISOString(),
      row.id,
    );
    const updated = db.prepare('SELECT * FROM messages WHERE id = ?').get(row.id) as unknown as MessageRow;
    const message = toMessage(updated);
    if (isMember(row.chat_id, me)) emitToChat(row.chat_id, 'message:new', message);
    res.json({ message });
  }),
);

messagesRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id) as unknown as MessageRow | undefined;
    if (!row) throw new HttpError(404, 'Message not found');
    if (row.sender_id !== me) throw new HttpError(403, 'Only the sender can delete');
    db.prepare('UPDATE messages SET deleted = 1, body = ?, attachment = NULL WHERE id = ?').run('', row.id);
    db.prepare('DELETE FROM reactions WHERE message_id = ?').run(row.id);
    removeAttachment(row.attachment, me);
    const updated = db.prepare('SELECT * FROM messages WHERE id = ?').get(row.id) as unknown as MessageRow;
    const message = toMessage(updated);
    if (isMember(row.chat_id, me)) emitToChat(row.chat_id, 'message:new', message);
    res.json({ message });
  }),
);

// تفاعل بإيموجي: تبديل (إضافة أو إزالة) للمستخدم الحالي
messagesRouter.post(
  '/:id/reactions',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const row = db
      .prepare('SELECT * FROM messages WHERE id = ?')
      .get(req.params.id) as unknown as MessageRow | undefined;
    if (!row || row.deleted) throw new HttpError(404, 'Message not found');
    if (!isMember(row.chat_id, me)) throw new HttpError(403, 'Not a member');
    const body = bodyObject(req.body);
    const emoji = str(body.emoji, 'emoji', 1, 8);
    const existing = db
      .prepare('SELECT 1 FROM reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
      .get(row.id, me, emoji);
    if (existing) {
      db.prepare('DELETE FROM reactions WHERE message_id = ? AND user_id = ? AND emoji = ?').run(
        row.id,
        me,
        emoji,
      );
    } else {
      db.prepare(
        'INSERT INTO reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)',
      ).run(row.id, me, emoji, new Date().toISOString());
    }
    const updated = db.prepare('SELECT * FROM messages WHERE id = ?').get(row.id) as unknown as MessageRow;
    const message = toMessage(updated);
    emitToChat(row.chat_id, 'message:new', message);
    res.json({ message });
  }),
);
