import { Router } from 'express';
import { isLanguage, ACCENTS } from '@ashossend/shared';
import { db, getUser, toUser, type UserRow } from '../db.js';
import { wrap, requireAuth, type AuthedRequest } from '../middleware.js';
import { bodyObject, hex, HttpError, oneOf, str } from '../validation.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get(
  '/search',
  wrap(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const me = (req as AuthedRequest).userId;
    if (q.length < 1) {
      res.json({ users: [] });
      return;
    }
    const rows = db
      .prepare(
        `SELECT * FROM users WHERE id != ? AND (username LIKE ? OR display_name LIKE ?) LIMIT 20`,
      )
      .all(me, `%${q}%`, `%${q}%`) as unknown as UserRow[];
    res.json({ users: rows.map(toUser) });
  }),
);

usersRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const user = getUser(req.params.id);
    if (!user) throw new HttpError(404, 'User not found');
    res.json({ user });
  }),
);

usersRouter.patch(
  '/me',
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const body = bodyObject(req.body);
    const current = getUser(me);
    if (!current) throw new HttpError(404, 'User not found');

    const displayName = body.displayName === undefined ? current.displayName : str(body.displayName, 'displayName', 1, 60);
    const bio = body.bio === undefined ? current.bio : str(body.bio, 'bio', 0, 200);
    const avatarColor = hex(body.avatarColor, 'avatarColor', current.avatarColor);
    const accent = hex(body.accent, 'accent', current.accent);
    const language = oneOf(body.language, 'language', ['ar', 'en', 'fr', 'es'] as const, current.language);
    if (!isLanguage(language)) throw new HttpError(400, 'Invalid language');
    if (!ACCENTS.some((a) => a.value === accent) && accent !== current.accent) {
      // لون مخصص مسموح به أيضاً، طالما hexx صحيح
    }

    db.prepare(
      `UPDATE users SET display_name = ?, bio = ?, avatar_color = ?, accent = ?, language = ? WHERE id = ?`,
    ).run(displayName, bio, avatarColor, accent, language, me);
    res.json({ user: getUser(me) });
  }),
);
