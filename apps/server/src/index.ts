import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { HttpError } from './validation.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { contactsRouter } from './routes/contacts.js';
import { chatsRouter } from './routes/chats.js';
import { messagesRouter } from './routes/messages.js';
import { uploadsRouter } from './routes/uploads.js';
import { setupRealtime } from './realtime.js';

const app = express();
app.use(cors({ origin: config.clientOrigin, credentials: true }));

// مسار الرفع يقرأ جسماً كبيراً بنفسه (50mb)، لذلك نركّبه قبل المحلل العام
app.use('/api/uploads', uploadsRouter);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'ASHOSSEND', time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/messages', messagesRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // أخطاء محلل الجسم (JSON غير صالح أو حجم أكبر من الحد) تحمل رمز حالة جاهزاً
  const maybe = err as { status?: unknown; statusCode?: unknown; message?: unknown };
  const status =
    typeof maybe.status === 'number'
      ? maybe.status
      : typeof maybe.statusCode === 'number'
        ? maybe.statusCode
        : 0;
  if (status >= 400 && status < 600) {
    res.status(status).json({ error: typeof maybe.message === 'string' ? maybe.message : 'Request error' });
    return;
  }
  console.error('[server]', err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = http.createServer(app);
setupRealtime(server, config.clientOrigin);

server.listen(config.port, () => {
  console.log(`🕸️  ASHOSSEND server ready on http://localhost:${config.port}`);
});
