# ASHOSSEND — أشوسيند 🕸️

تطبيق مراسلة بطابع **هادئ**، خطوط حمراء افتراضياً (قابلة للتغيير من الإعدادات)، شعار عنكبوت/بطل بلازمي أسطوري، ودعم **4 لغات**: العربية، الإنجليزية، الفرنسية، الإسبانية.

> ملاحظة حقوقية: الشعار **أصلي ومستوحى** من صورة المستخدم ومن طابع الأبطال العنكبوتيين؛ لا ينسخ شعار أو وجه Spider-Man الرسمي، حتى يمكن استخدامه بأمان في متجر أو كعلامة تجارية خاصة.

---

## البنية

| المسار | الوظيفة |
| --- | --- |
| `packages/shared` | الأنواع، الترجمات، الألوان، ثوابت الشعار (تُبنى إلى `dist`) |
| `apps/server` | Node.js + TypeScript + `node:sqlite` + Socket.IO — حسابات، جهات اتصال، محادثات، رسائل فورية |
| `apps/web` | React + Vite + Tailwind — **PWA قابلة للتثبيت** |
| `apps/mobile` | Expo / React Native — نسخة الموبايل للـ APK |
| `scripts/` | توليد الشعار الأسطوري والأيقونات محلياً بـ PIL (بدون أي رصيد مدفوع) |
| `.github/workflows/android-apk.yml` | بناء APK مجاني وتوقيعه ورفعه إلى GitHub Releases |

الميزات: تسجيل/دخول، بحث عن مستخدمين، إضافة جهات اتصال، محادثات ثنائية وجماعية، رسائل فورية، حالة متصل/كتابة/قراءة، تعديل وحذف الرسائل، تعدد لغات مع RTL، 8 ألوان جاهزة + لون مخصص، مظهر فاتح/داكن، **الإشعارات داخل التطبيق + اهتزاز**، و**الميزات الخمس**: صور وملفات، ردود وتفاعلات، رسائل صوتية، قنوات، بحث متقدم (نص/مرسل/تاريخ).

> الملفات تُحفظ محلياً في `apps/server/data/uploads` (خارج Git) وتُرسل عبر رابط بمفتاح عشوائي. الحد الحالي للرفع في النموذج الأولي ~35 ميغابايت لكل ملف؛ يمكن رفعه لاحقاً عند الحاجة.

---

## التشغيل محلياً

```bash
npm install
npm run build -w @ashossend/shared
npm run dev:server     # http://localhost:4000
npm run dev:web        # http://localhost:5173  (بروكسي /api و /socket.io إلى 4000)
```

أو `npm run dev` للاثنين معاً. قاعدة البيانات تُنشأ تلقائياً في `apps/server/data/ashossend.db`.

للموبايل (محاكي أندرويد أو جهاز على نفس الشبكة):

```bash
npm run dev:mobile
# ثم عدّل Server URL من الإعدادات إلى IP جهازك: http://192.168.1.5:4000
```

---

## APK مجاني بالسيدلود (بدون مصاري) ✅

1. أنشئ مستودع GitHub وادفع هذا المجلد إليه:
   ```bash
   git init
   git add .
   git commit -m "ASHOSSEND first build"
   git remote add origin https://github.com/<your-name>/<your-repo>.git
   git push -u origin main
   ```
2. افتح **Actions** → اختر «Build free Android APK» → **Run workflow**.
3. بعد انتهاء البناء، حمّل الملف `ashossend-apk` من صفحة الـ workflow (أو من **Artifacts**).
4. لرابط دائم داخل التطبيق: أنشئ وسم إصدار:
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
   الـ workflow سينشر Release ويمرر الملف باسم `ashossend.apk`، فيصبح الرابط:
   `https://github.com/<your-name>/<your-repo>/releases/latest/download/ashossend.apk`
5. إن كان اسم مستودعك مختلفاً، غيّر `VITE_APK_URL` أثناء بناء الويب:
   ```bash
   VITE_APK_URL=https://github.com/<you>/<repo>/releases/latest/download/ashossend.apk npm run build -w @ashossend/web
   ```
6. على الهاتف: فعّل «تثبيت تطبيقات من مصادر غير معروفة»، افتح رابط APK وثبّته، ثم من **الإعدادات** اضبط **API URL** إلى عنوان السيرفر.

البناء مجاني بالكامل: سيرفرات GitHub + Android SDK الموجودة على الـ runner + توقيع بمفتاح مُولّد داخل الـ workflow. لا حساب Expo ولا رسوم متجر.

> تنبيه: كل running يُولّد مفتاح توقيع جديد. إذا ثبّت المستخدم نسخة قديمة وحدّثها بمفتاح مختلف، قد يحتاج إلغاء التثبيت أولاً. للتحديث السلس لاحقاً، خزّن الـ keystore كـ GitHub Secret (انظر «مفتاح توقيع ثابت» أدناه).

### مفتاح توقيع ثابت (تحديثات سلسة)

الـ workflow يستخدم مفتاحاً ثابتاً إذا وُجد السرّان التاليان في GitHub (Settings ← Secrets and variables ← Actions):

| السرّ | المحتوى |
| --- | --- |
| `KEYSTORE_BASE64` | محتوى ملف المفتاح (`.p12` أو `.jks`) مُرمَّزاً بـ base64 في سطر واحد |
| `KEYSTORE_PASSWORD` | كلمة مرور المفتاح (اسم المفتاح داخله: `ashossend`) |

توليد مفتاح جديد (بدون Java، بـ openssl):

```bash
mkdir -p ~/ashossend-signing && cd ~/ashossend-signing
PASS=$(openssl rand -base64 24)
openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 10000 \
  -subj "/CN=ASHOSSEND, OU=Mobile, O=ASHOSSEND, L=Riyadh, C=SA"
openssl pkcs12 -export -out release.p12 -inkey key.pem -in cert.pem -name ashossend -passout "pass:$PASS"
base64 -w 0 release.p12 > release.p12.base64
echo "KEYSTORE_PASSWORD=$PASS"
```

احتفظ بـ `release.p12` و`$PASS` في مكان آمن (مدير كلمات مرور). من يفقدهما لا يستطيع إصدار تحديثات للتطبيق نفسه.

### لماذا لا App Store / Google Play مجاناً؟

- Apple: عضوية **$99/سنة** للنشر (الحساب المجاني يسمح بالتجربة على أجهزتك عبر Xcode فقط).
- Google: **$25 مرة واحدة** لتسجيل Play Console + تحقق هوية واختبارات.
- البديل المجاني: **PWA** (ثبّت من المتصفح على iOS/Android)، أو **APK بالسيدلود** كما فوق.

---

## PWA (تثبيت من المتصفح — مجاني)

انشر مجلد `apps/web/dist` على أي استضافة مجانية (Netlify / Vercel / GitHub Pages). افتح الرابط من الهاتف ثم:
- Android: زر «Install app» من قائمة المتصفح أو زر التثبيت داخل الإعدادات.
- iOS: زر المشاركة ← «Add to Home Screen».

يجب ضبط `VITE_API_URL` إلى رابط السيرفر العام أثناء بناء الويب، وإضافة نفس الرابط إلى `CLIENT_ORIGIN` في السيرفر و`cors`.

---

## متغيرات البيئة

`apps/server/.env` (انسخ من `.env.example` ثم املأ `JWT_SECRET`):

```
PORT=4000
JWT_SECRET=            # 32 حرفاً عشوائياً على الأقل — إلزامي في الإنتاج
DB_PATH=./data/ashossend.db
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development   # production عند النشر
UPLOAD_QUOTA_MB=500    # حصة المرفقات لكل مستخدم
```

السيرفر يقرأ `.env` تلقائياً عند الإقلاع (بدون حزمة إضافية)، والقيم الموجودة في بيئة النظام لها الأولوية.
عند `NODE_ENV=production` يرفض السيرفر الإقلاع إذا كان `JWT_SECRET` فارغاً أو أقصر من 32 حرفاً، حتى لا يُنشر بسر تطوير معروف.

`apps/web`: `VITE_API_URL`، `VITE_APK_URL`.
`apps/mobile`: `EXPO_PUBLIC_API_URL` (اختياري؛ الافتراضي `http://10.0.2.2:4000` ويمكن تغييره من الإعدادات).

---

## تجربة عامة عبر نفق مؤقت (بدون استضافة)

لمشاركة التطبيق مع أشخاص ليجرّبوه من أجهزتهم بدون استضافة:

1. مرة واحدة: ثبّت `cloudflared`، وأنشئ `apps/server/.env` (من `.env.example`) وفيه `JWT_SECRET` عشوائي (32 حرفاً على الأقل) و`CLIENT_ORIGIN=http://localhost:5173,https://*.trycloudflare.com`.
2. شغّل `bash scripts/demo.sh` (يبني المشروع ثم يشغّل السيرفر والنفق).
3. سيظهر رابط `https://xxxx.trycloudflare.com`. هذا رابط التطبيق والـ API معاً، لأن السيرفر يقدّم الواجهة المبنية من نفس الرابط. شاركه مع من تريد.

الحدود والمخاطر:

- الرابط مؤقت: يتغير في كل تشغيل، ويتوقف إذا أطفأت اللابتوب أو انقطع الاتصال.
- من يملك الرابط يستطيع التسجيل والدخول. لا يوجد حد لمحاولات الدخول ولا حماية من الإساءة، فلا تنشره علناً.
- البيانات على قرص اللابتوب في `apps/server/data`، والسرعة محدودة بسرعة رفع اللابتوب.
- تطبيق الموبايل (APK): من **الإعدادات** اضبط **API URL** على نفس الرابط.

---

## استضافة على Render (خطة مجانية، خدمة واحدة)

الملف `render.yaml` في جذر المستودع يعرّف **خدمة واحدة** تخدم الواجهة (PWA) والـ API معاً، فيكون للناس رابط واحد يفتحونه من المتصفح:

| الخدمة | النوع | الرابط المتوقع |
| --- | --- | --- |
| `ashossend` | Node (الواجهة + الـ API) | `https://ashossend.onrender.com` |

الخطوات:

1. أنشئ حساباً على [render.com](https://render.com) واربطه بحساب GitHub.
2. اختر **New +** ← **Blueprint**، ثم اختر المستودع `ASHOSSEND-APP` واضغط **Apply**.
3. Render يبني المشروع (shared + server + web) ويولّد `JWT_SECRET` تلقائياً.
4. بعد نجاح البناء: افتح `https://ashossend.onrender.com/api/health` وتأكد من ردّ `{"ok":true,...}`، ثم افتح الرابط الرئيسي في المتصفح.
5. في تطبيق الموبايل: من **الإعدادات** اضبط **API URL** إلى `https://ashossend.onrender.com`.

ملاحظات:

- **الخطة المجانية** (`plan: free`): لا يوجد قرص دائم، فقاعدة البيانات (SQLite) والمرفقات **تُفقد عند كل إعادة تشغيل أو نشر جديد**، والسيرفر ينام بعد 15 دقيقة بلا زوار (أول طلب بعده بطيء). مناسبة للتجربة، لا للاستخدام الحقيقي.
- للترقية: غيّر `plan` إلى `starter` وأضف قرصاً دائماً (`disk` مع `mountPath: /var/data` و`DB_PATH=/var/data/ashossend.db`) — انظر تاريخ Git للإعداد السابق.
- إذا كان الاسم `ashossend` محجوزاً، غيّره في `render.yaml` **وفي `CLIENT_ORIGIN`** (النمط `https://<الاسم>-*.onrender.com` مسموح تلقائياً)، ثم أعد النشر.
- لا ترفع عدد النسخ (instances) فوق 1: القاعدة SQLite وحالة الاتصال في الذاكرة لنسخة واحدة.
- تقديم الواجهة من السيرفر يتم في `apps/server/src/index.ts` (مجلد `apps/web/dist` إن وُجد)، والـ CORS في `isAllowedOrigin` داخل `apps/server/src/config.ts`.

---

## قائمة تحقق قبل النشر

1. `apps/server/.env` فيه `JWT_SECRET` عشوائي و`NODE_ENV=production` و`CLIENT_ORIGIN` = رابط الواجهة.
2. السيرفر خلف HTTPS (Reverse proxy مثل Nginx أو Caddy) — التوكن يُرسل في ترويسة `Authorization`، وبدون HTTPS يمكن التقاطه.
3. `apps/web` بُنيت بـ `VITE_API_URL` = رابط السيرفر العام (`npm run build -w @ashossend/web`).
4. مجلد `apps/server/data` (القاعدة + `uploads`) على قرص دائم و**خارج Git**، ونسخة احتياطية دورية.
5. جرّب يدوياً: تسجيل، محادثة، صورة، ملف، رسالة صوتية، تفاعل، رد، بحث، قناة.

### المرفقات (حدود النموذج الأولي)

- الرفع يتم كـ base64 داخل JSON، بحد ~35 ميغابايت للملف و`UPLOAD_QUOTA_MB` لكل مستخدم.
- الصور والصوت والفيديو تُعرض مباشرة، وما عداها (HTML، SVG، PDF…) يُنزَّل ولا يُعرض — حتى لا يشغّل سكربت على أصل الـ API.
- الملف يُحذف من القرص عند حذف رسالته، والملفات التي لا تُستعمل في رسالة تُحذف بعد 24 ساعة.
- الوصول للملف عبر مفتاح عشوائي في الرابط (`/api/uploads/:id?key=…`) بلا JWT: من يملك الرابط يفتح الملف.
- ميزة «الهمس المؤقت» (رسائل تذوب تلقائياً) **مؤجّلة**: أنواعها ونصوصها موجودة في `packages/shared` لكن بلا تنفيذ في السيرفر أو الواجهات.

## الشعار والأيقونات

الشعار المعتمد للتطبيق هو الصورة المختارة في `apps/web/public/brand/ashossend-legend-logo.png`، ومنها تُولَّد كل الأيقونات:

```bash
python3 scripts/generate-icons.py   # يحدّث أيقونات PWA + APK من صورة الشعار
```

لتغيير الشعار لاحقاً، استبدل ملف `ashossend-legend-logo.png` ثم شغّل الأمر أعلاه وأعد بناء الويب (`npm run build`). (`scripts/generate-legend-logo.py` سكربت قديم اختياري ولا يُستخدم حالياً.)

---

## أوامر تحقق

```bash
npm run check                       # أنواع الخادم والويب
npm run build                       # shared + server + web + PWA
npm run typecheck -w @ashossend/mobile
```
