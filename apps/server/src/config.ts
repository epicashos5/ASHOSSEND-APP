import fs from 'node:fs';
import path from 'node:path';

// تحميل ملف .env يدوياً بدون حزمة خارجية.
// القيم الموجودة مسبقاً في بيئة النظام لها الأولوية ولا تُستبدل.
function loadEnvFile(file: string): void {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile(path.resolve(process.env.ENV_FILE ?? '.env'));

const DEV_SECRET = 'dev-only-secret-change-me';
const PLACEHOLDER_SECRET = 'change-this-to-a-long-random-string';
const rawSecret = process.env.JWT_SECRET;

// سر ضعيف = أي شخص يستطيع تزوير تسجيل الدخول، لذلك نمنع الإقلاع في الإنتاج
if (!rawSecret || rawSecret === PLACEHOLDER_SECRET || rawSecret.length < 32) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET غير مضبوط أو قصير (32 حرفاً على الأقل). أضفه في apps/server/.env قبل التشغيل في الإنتاج.',
    );
  }
  console.warn(
    '⚠️  JWT_SECRET غير مضبوط أو قصير — يُستخدم سر تطوير مؤقت. لا تنشر بهذا الشكل (اضبط NODE_ENV=production ليمنع الإقلاع).',
  );
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: rawSecret ?? DEV_SECRET,
  dbPath: path.resolve(process.env.DB_PATH ?? './data/ashossend.db'),
  clientOrigin: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// هل يُسمح لهذا الأصل؟ تطابق تام، أو نمط فيه * يطابق مقطعاً واحداً
// (مثل https://*.trycloudflare.com لروابط النفق المؤقتة).
// الطلبات بلا Origin (تطبيق الموبايل، curl) مسموحة دائماً.
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  return config.clientOrigin.some((pattern) => {
    if (!pattern.includes('*')) return pattern === origin;
    const regex = new RegExp(`^${pattern.split('*').map(escapeRegExp).join('[^.]+')}$`);
    return regex.test(origin);
  });
}
