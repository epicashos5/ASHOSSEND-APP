import { Router } from 'express';
import { randomId, hashPassword, signToken, verifyPassword } from '../crypto.js';
import { db, getUser, toUser } from '../db.js';
import { wrap, requireAuth, type AuthedRequest } from '../middleware.js';
import { bodyObject, HttpError, str } from '../validation.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  wrap(async (req, res) => {
    const body = bodyObject(req.body);
    const username = str(body.username, 'username', 3, 32).replace(/[^a-zA-Z0-9._-]/g, '');
    const displayName = body.displayName ? str(body.displayName, 'displayName', 1, 60) : username;
    const password = str(body.password, 'password', 6, 128);
    if (username.length < 3) throw new HttpError(400, 'Invalid username');

    const existing = db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE').get(username);
    if (existing) throw new HttpError(409, 'Username already taken');

    const id = randomId('u_');
    const language = typeof body.language === 'string' ? body.language : 'ar';
    const accent = typeof body.accent === 'string' ? body.accent : '#D1495B';
    db.prepare(
      `INSERT INTO users (id, username, display_name, password_hash, avatar_color, bio, presence, language, accent, created_at)
       VALUES (?, ?, ?, ?, ?, '', 'offline', ?, ?, ?)`,
    ).run(id, username, displayName, hashPassword(password), accent, language, accent, new Date().toISOString());

    res.status(201).json({ token: signToken(id), user: getUser(id) });
  }),
);

authRouter.post(
  '/login',
  wrap(async (req, res) => {
    const body = bodyObject(req.body);
    const username = str(body.username, 'username', 1, 32);
    const password = str(body.password, 'password', 1, 128);
    const row = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(username) as
      | { id: string; password_hash: string }
      | undefined;
    if (!row || !verifyPassword(password, row.password_hash)) {
      throw new HttpError(401, 'Invalid credentials');
    }
    db.prepare("UPDATE users SET presence = 'online' WHERE id = ?").run(row.id);
    res.json({ token: signToken(row.id), user: getUser(row.id) });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  wrap(async (req, res) => {
    res.json({ user: getUser((req as AuthedRequest).userId) });
  }),
);
