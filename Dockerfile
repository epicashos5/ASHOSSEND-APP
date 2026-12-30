# صورة Docker لـ ASHOSSEND: تبني الحزم الثلاث (shared + server + web) وتشغّل السيرفر.
# السيرفر يقدّم الواجهة والـ API معاً على منفذ واحد، فلا نحتاج خدمة ثانية.

FROM node:22-bookworm-slim

# شهادات TLS (للاتصال الخارجي أثناء البناء)
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# طبقة الاعتماديات أولاً (تغيّر نادر) حتى تُخزَّن مؤقتاً
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
# نثبّت اعتماديات الحزم الثلاث المطلوبة فقط (بدون Expo للموبايل) حتى تكون الصورة صغيرة
RUN npm ci --no-audit --no-fund \
    --workspace @ashossend/shared \
    --workspace @ashossend/server \
    --workspace @ashossend/web \
    --include-workspace-root

# بقية المصدر
COPY . .

# رابط APK يُحقن وقت البناء (اختياري)
ARG VITE_APK_URL=""
ENV VITE_APK_URL=$VITE_APK_URL

RUN npm run build -w @ashossend/shared \
    && npm run build -w @ashossend/server \
    && npm run build -w @ashossend/web

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# التشغيل: npm start يشغّل apps/server/dist/index.js
CMD ["npm", "start"]
