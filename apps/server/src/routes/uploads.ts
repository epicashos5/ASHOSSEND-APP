import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import type { Attachment } from '@ashossend/shared';
import { db, UPLOAD_DIR, type UploadRow } from '../db.js';
import { randomId } from '../crypto.js';
import { wrap, requireAuth, type AuthedRequest } from '../middleware.js';
import { bodyObject, HttpError, str } from '../validation.js';

export const uploadsRouter = Router();

// الحد الأقصى للنموذج الأولي: ~35 ميغابايت بعد ترميز base64 (يرفع لاحقاً عند الحاجة)
const MAX_BYTES = 35 * 1024 * 1024;

// أنواع تُعرض مباشرة في المتصفح/التطبيق فقط؛ ما عداها يُنزَّل كملف.
// السبب الأمني: ملف HTML أو SVG يُعرض inline قد يشغّل سكربت على أصل الـ API.
const INLINE_TYPES = /^(image\/(png|jpe?g|webp|gif)|audio\/[\w.+-]+|video\/[\w.+-]+)$/i;

// صيغة نوع محتوى آمنة للترويسة (تمنع حقن ترويسات HTTP)
const SAFE_MIME = /^[\w.+-]+\/[\w.+-]+(;\s*[\w.+-]+=[\w.+-]+)*$/;

// حصة تخزين لكل مستخدم (ميغابايت) حتى لا يمتلئ قرص السيرفر
const QUOTA_BYTES = Math.max(Number(process.env.UPLOAD_QUOTA_MB ?? 500) || 500, 50) * 1024 * 1024;

// حذف الملفات التي رُفعت ولم تُستعمل في رسالة، بعد مرور 24 ساعة
function cleanupOrphanUploads(): void {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const old = db
    .prepare('SELECT id, file_name FROM uploads WHERE created_at < ? LIMIT 200')
    .all(cutoff) as { id: string; file_name: string }[];
  for (const upload of old) {
    const used = db
      .prepare('SELECT 1 FROM messages WHERE attachment LIKE ? LIMIT 1')
      .get(`%/api/uploads/${upload.id}?%`);
    if (used) continue;
    db.prepare('DELETE FROM uploads WHERE id = ?').run(upload.id);
    try {
      fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(upload.file_name)));
    } catch {
      // الملف غير موجود أصلاً — لا مشكلة
    }
  }
}

uploadsRouter.post(
  '/',
  requireAuth,
  // هذا المسار وحده يقبل جسماً كبيراً؛ بقية المسارات محدودة في index.ts
  express.json({ limit: '50mb' }),
  wrap(async (req, res) => {
    const me = (req as AuthedRequest).userId;
    const body = bodyObject(req.body);
    const name = str(body.name, 'name', 1, 180).replace(/[\r\n"\\]/g, '_');
    const mimeRaw = str(body.mime, 'mime', 1, 120);
    const mime = SAFE_MIME.test(mimeRaw) ? mimeRaw : 'application/octet-stream';
    const data = str(body.data, 'data', 1, MAX_BYTES * 2);
    const base64 = data.includes(',') ? data.slice(data.indexOf(',') + 1) : data;
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      throw new HttpError(413, 'File too large');
    }

    cleanupOrphanUploads();
    const used = db
      .prepare('SELECT COALESCE(SUM(size), 0) AS total FROM uploads WHERE owner_id = ?')
      .get(me) as { total: number };
    if (used.total + buffer.length > QUOTA_BYTES) {
      throw new HttpError(413, 'Storage quota exceeded');
    }

    const id = randomId('u_');
    const accessKey = randomId('k_') + randomId('k_');
    const fileName = `${id}.bin`;
    fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buffer);
    db.prepare(
      `INSERT INTO uploads (id, owner_id, access_key, name, mime, size, file_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, me, accessKey, name, mime, buffer.length, fileName, new Date().toISOString());

    const attachment: Attachment = {
      name,
      mime,
      size: buffer.length,
      url: `/api/uploads/${id}?key=${accessKey}`,
    };
    res.status(201).json({ attachment });
  }),
);

// الوصول عبر مفتاح عشوائي في الرابط: لا نضع JWT داخل URL
uploadsRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const row = db.prepare('SELECT * FROM uploads WHERE id = ?').get(req.params.id) as
      | UploadRow
      | undefined;
    const key = typeof req.query.key === 'string' ? req.query.key : '';
    if (!row || !key || key !== row.access_key) throw new HttpError(404, 'File not found');
    const filePath = path.join(UPLOAD_DIR, path.basename(row.file_name));
    if (!fs.existsSync(filePath)) throw new HttpError(404, 'File not found');
    // نقرر حسب النوع الأساسي (بدون معاملات مثل codecs=opus)
    const safeMime = SAFE_MIME.test(row.mime) ? row.mime : 'application/octet-stream';
    const baseMime = safeMime.split(';')[0].trim();
    res.setHeader('Content-Type', safeMime);
    res.setHeader('Content-Length', String(row.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const disposition = INLINE_TYPES.test(baseMime) ? 'inline' : 'attachment';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(row.name)}"`);
    fs.createReadStream(filePath).pipe(res);
  }),
);
