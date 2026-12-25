import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from './crypto.js';
import { getUser } from './db.js';
import { HttpError } from './validation.js';

export interface AuthedRequest extends Request {
  userId: string;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const userId = token ? verifyToken(token) : null;
  if (!userId || !getUser(userId)) {
    next(new HttpError(401, 'Unauthorized'));
    return;
  }
  (req as AuthedRequest).userId = userId;
  next();
}

export function wrap(
  fn: (req: Request, res: Response) => void | Promise<void>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}
