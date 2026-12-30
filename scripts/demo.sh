#!/usr/bin/env bash
# تشغيل نسخة تجريبية عامة: سيرفر ASHOSSEND + نفق Cloudflare يعطي رابط HTTPS مؤقتاً.
# الرابط يتغير في كل تشغيل، ويعمل ما دام هذا السكربت شغّالاً واللابتوب متصلاً بالإنترنت.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v cloudflared >/dev/null 2>&1 || {
  echo "cloudflared غير مثبت. راجع:"
  echo "https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
  exit 1
}
[ -f apps/server/.env ] || { echo "أنشئ apps/server/.env (انسخه من .env.example)"; exit 1; }

# بناء الحزم الثلاث (الواجهة تُقدَّم من السيرفر نفسه، فيكفي رابط واحد)
VITE_APK_URL="${VITE_APK_URL:-https://github.com/epicashos5/ASHOSSEND-APP/releases/latest/download/ashossend.apk}" \
  npm run build >/dev/null

# تشغيل السيرفر مباشرة (بدون npm) حتى يتوقف نظيفاً عند الخروج
(cd apps/server && exec node dist/index.js) >/tmp/ashossend-server.log 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
sleep 2

echo "السيرفر يعمل على http://localhost:4000 — جارٍ فتح النفق..."
echo "سيظهر الرابط (https://….trycloudflare.com) في الأسطر التالية. أوقف كل شيء بـ Ctrl+C."
cloudflared tunnel --no-autoupdate --url http://localhost:4000 2>&1 | tee /tmp/ashossend-tunnel.log
