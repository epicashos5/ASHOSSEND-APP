import { Router } from 'express';
import { db, getUser, toUser, type UserRow } from '../db.js';
import { wrap, requireAuth, type AuthedRequest } from '../middleware.js';
import { bodyObject, HttpError, str } from '../validation.js';

export const contactsRouter = Router();
contactsRouter.use(requireAuth);

contactsRouter.get(
  '/',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const rows = db
      .prepare(
        `SELECT u.* FROM contacts c JOIN users u ON u.id = c.peer_id WHERE c.user_id = ? ORDER BY u.display_name`,
      )
      .all(me) as unknown as UserRow[];
    res.json({ contacts: rows.map(toUser) });
  }),
);

contactsRouter.post(
  '/',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const body = bodyObject(req.body);
    const username = str(body.username, 'username', 1, 32);
    const peer = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(username) as unknown as
      | UserRow
      | undefined;
    if (!peer) throw new HttpError(404, 'User not found');
    if (peer.id === me) throw new HttpError(400, 'Cannot add yourself');
    db.prepare('INSERT OR IGNORE INTO contacts (user_id, peer_id, created_at) VALUES (?, ?, ?)').run(
      me,
      peer.id,
      new Date().toISOString(),
    );
    res.status(201).json({ contact: getUser(peer.id) });
  }),
);

contactsRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    db.prepare('DELETE FROM contacts WHERE user_id = ? AND peer_id = ?').run(me, req.params.id);
    res.status(204).end();
  }),
);
