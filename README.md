<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/frontend/public/brand/riwaq-wordmark-inverse.svg">
    <img src="apps/frontend/public/brand/riwaq-wordmark.svg" alt="رِواق" width="200">
  </picture>

  <h1>رِواق · Riwaq</h1>
  <p><strong>أكاديميتك باسمك، ومحتواك وطلابك في مكان واحد.</strong></p>
  <p>منصة تعليمية متعددة الأكاديميات، بواجهة عربية وإدارة مستقلة لكل مدرس.</p>

  <p>
    <a href="https://riwaq-academy.org">المنصة</a> ·
    <a href="#المميزات">المميزات</a> ·
    <a href="#التشغيل-المحلي">التشغيل المحلي</a> ·
    <a href="#الاختبارات-والتحقق">الاختبارات</a> ·
    <a href="#النشر-والتشغيل">النشر</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&amp;logoColor=white" alt="Node.js 22">
    <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&amp;logoColor=white" alt="Next.js 16">
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript 5">
    <img src="https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?logo=postgresql&amp;logoColor=white" alt="PostgreSQL 15+">
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS 4">
  </p>
</div>

---

## نظرة عامة

تتيح **رِواق** للمدرسين والأكاديميات نشر دوراتهم عبر نطاق فرعي مستقل، وإدارة الطلاب والمحتوى والاختبارات والإيصالات من لوحة واحدة. لكل أكاديمية بيانات وصلاحيات منفصلة، بينما يدير المشرف العام اشتراكات الأكاديميات ومتابعة المنصة.

واجهة عربية من اليمين إلى اليسار، ووضع داكن، وتجربة استخدام متجاوبة للطالب والمدرس وفريق الأكاديمية.

## المميزات

| المجال | ما توفره المنصة |
|---|---|
| الأكاديميات | نطاق فرعي، هوية وإعدادات مستقلة، وعزل البيانات والصلاحيات |
| المحتوى | دورات ووحدات ودروس، مرفقات، رفع فيديو مباشر ومتعدد الأجزاء، وإعدادات SEO |
| تجربة الطالب | مشاهدة الدروس، حفظ التقدم، مناقشات، إعجابات وتقييمات |
| الاختبارات | أسئلة اختيار ومقالية، تصحيح آلي للاختيار، مراجعة يدوية للمقالي، ونتائج محفوظة |
| إدارة الفريق | مدرسون ومساعدون بصلاحيات محددة، وإدارة حسابات الطلاب |
| الدفع | بيانات تحويل تحددها الأكاديمية، رفع إيصال، ومراجعة واعتماد أو رفض |
| الاسترداد | طلب ومراجعة الاسترداد، مع معالجة صلاحية الوصول للمحتوى |
| التسويق | كوبونات نسبة أو مبلغ ثابت، وحدود استخدام وإيقاف وإعادة تفعيل |
| المتابعة | تقارير، إشعارات داخلية، وتذاكر دعم |
| إدارة المنصة | لوحة المشرف العام، اشتراكات الأكاديميات، وإيقافها وإعادة تفعيلها |

### التجربة والاشتراك

- تجربة لمدة **7 أيام** بمزايا باقة **ULTRA**، ضمن حدود الاستخدام المطبقة.
- تتوقف تسجيلات الطلاب والمشتريات الجديدة عند انتهاء الاشتراك.
- تتجمد تعديلات فريق الأكاديمية بعد انتهاء مهلة السماح، ومدتها **3 أيام**.
- يظل الطالب المسجل قادرًا على الوصول إلى المحتوى الذي يملك صلاحية له. انتهاء اشتراك المدرس يختلف عن إيقاف الأكاديمية إداريًا، الذي يمنع الوصول إليها.

### الفيديو والدفع

الوصول إلى الفيديو يخضع للتحقق من صلاحية الطالب، مع روابط مؤقتة وعلامة مائية ببياناته. هذه وسائل للتحكم في الوصول وردع التسريب؛ **لا تضمن منع تسجيل الشاشة**.

في مسار الإيصالات اليدوية، يحوّل الطالب الأموال إلى بيانات الأكاديمية ثم يرفع الإيصال للمراجعة. اعتماد الإيصال أو طلب الاسترداد داخل المنصة **لا ينفّذ تحويلًا بنكيًا تلقائيًا**. التكاملات الخارجية تعتمد على إعدادها والتحقق منها بصورة مستقلة.

## التقنيات والبنية

| الطبقة | التقنيات |
|---|---|
| الواجهة | Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Axios |
| واجهة API | Express 5 · Node.js · TypeScript |
| قاعدة البيانات | PostgreSQL 15+ · Prisma 6 |
| التخزين | MinIO أو تخزين متوافق مع S3 · روابط رفع وقراءة مؤقتة |
| الجلسات والحماية | JWT · كوكيز HttpOnly · CSRF · Helmet · CORS · حدود طلبات عبر Redis |
| التشغيل | Docker Compose · Nginx · HTTPS · سجل طلبات · Sentry اختياري |

```mermaid
flowchart LR
    Browser["المتصفح"] --> Gateway["Nginx / HTTPS"]
    Gateway --> Web["Next.js"]
    Gateway --> API["Express API"]
    Web -->|SSR| API
    API --> DB[(PostgreSQL)]
    API --> Cache[(Redis)]
    API --> Storage["MinIO / S3"]
```

### هيكل المستودع

```text
apps/
  backend/       واجهة API والمنطق واختبارات الباك إند
  frontend/      صفحات Next.js والمكونات واختبارات الواجهة
packages/
  database/      مخطط Prisma والترحيلات والعميل المشترك
scripts/         التحقق والنشر والاستعادة واختبارات التشغيل
.github/
  workflows/     التكامل المستمر
docs/            أدلة التشغيل والسياسات وتقارير الفحص
```

## التشغيل المحلي

### المتطلبات

- **Node.js 22**، وهو الإصدار المستخدم في Docker وCI.
- **PostgreSQL 15+** وقاعدة تطوير باسم `riwaq` أو اسم تختاره في `DATABASE_URL`.
- **Redis** على المنفذ الافتراضي6379؛ مطلوب لاختبار HTTPS ووضع الإنتاج.
- **MinIO أو S3** عند اختبار التخزين الحقيقي؛ يوجد مسار تخزين محلي للتطوير.

### 1. تثبيت الاعتماديات

```bash
git clone https://github.com/abdelrahmanDev006/riwaq-saas.git
cd riwaq-saas
npm ci
cp .env.example .env
```

عدّل `.env` قبل التشغيل. استبدل القيم النموذجية، واضبط اتصال قاعدة التطوير، واجعل `ROOT_DOMAIN=localhost:3000` و`COOKIE_SECURE=false` للتطوير المحلي. لتوليد مفاتيح عشوائية:

```bash
openssl rand -hex 48  # JWT_SECRET
openssl rand -hex 32  # SSR_PROXY_SECRET، عند تفعيل هوية زوار SSR
```

لا تستخدم المفتاح نفسه للمتغيرين. يبقى `ALLOW_SUPER_ADMIN_BOOTSTRAP=false` افتراضيًا؛ فتحه لإنشاء أول مشرف إجراء إعداد مستقل، ثم يُغلق بعد الإنشاء.

### 2. إعداد بيئة الواجهة

أنشئ `apps/frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000
INTERNAL_API_URL=http://localhost:4000/api/v1
```

إذا فعّلت `SSR_PROXY_SECRET`، أضف **القيمة نفسها** إلى ملفي بيئة الخلفية والواجهة؛ المفتاح خاص بالخادم ولا يأخذ بادئة `NEXT_PUBLIC_`.

### 3. إعداد قاعدة البيانات

من جذر المستودع، ولّد العميل ثم طبّق الترحيلات. أمر Prisma المباشر أدناه يعمل من الجذر لقراءة `.env` الموجود فيه:

```bash
npm run generate:database
npx prisma migrate deploy --schema packages/database/prisma/schema.prisma
```

عند تعديل المخطط في التطوير، استخدم `migrate dev` لإنشاء ترحيل جديد. داخل أوامر workspace، مرّر `DATABASE_URL` في البيئة عند الحاجة. للإنتاج استخدم `migrate deploy`؛ لا تستبدله بـ `db push`.

### 4. بدء خوادم التطوير

```bash
npm run dev
```

| الخدمة | العنوان |
|---|---|
| المنصة | http://localhost:3000 |
| المشرف العام | http://localhost:3000/admin |
| API | http://localhost:4000/api/v1 |
| فحص الصحة | http://localhost:4000/health |
| لوحة الأكاديمية | `http://<subdomain>.localhost:3000/dashboard` |

وجود النطاق الفرعي وحده لا ينشئ أكاديمية؛ يجب أن تكون مسجلة في قاعدة البيانات.

## الاختبارات والتحقق

نفّذ الأوامر من جذر المستودع:

| الأمر | الغرض |
|---|---|
| `npm run test:backend` | اختبارات الباك إند مع PostgreSQL منفصل |
| `npm run test:ui -w frontend` | اختبارات المكونات وعميل API |
| `npm run test:e2e` | رحلة API عبر HTTPS بوضعproduction، مع CSRF وSecure cookies وRedis |
| `npm run typecheck:backend` | فحص أنواع الباك إند |
| `npm run lint` | فحص الواجهة بـESLint |
| `npm run build:frontend` | بناء واجهة الإنتاج |
| `npm run build:backend` | بناء الباك إند |
| `bash scripts/preflight.sh` | فحص إعدادات وخدمات بيئة النشر |

**قواعد الاختبار منفصلة عن التطوير والإنتاج.** اختبارات الباك إند تستخدم `TEST_DATABASE_URL` أو `riwaq_test` وتعيد تهيئة بياناتها. رحلة HTTPS تستخدم `E2E_DATABASE_URL` أو `riwaq_e2e` وتتطلب PostgreSQL وRedis. جهّز القواعد والترحيلات قبل الرحلة، ولا توجّهها إلى بيانات حقيقية.

تتضمن [سيرورة CI](.github/workflows/ci.yml) فحص الأنواع وESLint، واختبارات الواجهة والباك إند ورحلة HTTPS، والبناء، وفحوص تشغيل وتبعيات.

### نتائج موثقة — 9 أكتوبر 2026

| مجموعة التحقق | النتيجة | نطاق الدليل |
|---|---:|---|
| الباك إند |420/420|API ووحدات مع قاعدة اختبار |
| الواجهة |143/143|مكونات وعميل HTTP؛ أُعيدت قبل رفع الفرع |
| رحلة HTTPS |34/34|رحلة API، وليست جميع صفحات المتصفح |
| تخزين حقيقي |23/23|MinIO ورفع وقراءة وRange على بيانات صناعية |
| ما بعد النشر |32 ناجحًا|إعدادات وإصدار وصور تشغيل وخدمات |

هذه نتائج جولات محددة، وليست حالة CI مباشرة أو ضمانًا لتغطية جميع السيناريوهات.

**الضغط العالي:** اكتمل الاختبار على نسخة معزولة بحد1.5نواة، لكنه فشل عند200 و400 مستخدم افتراضي وفي الثبات عند50 بعد الزحام. نجاح100 لمدة30ثانية لا يثبت سعة إنتاج مستدامة، والمستخدم الافتراضي لا يعني طالبًا يشاهد فيديو. التفاصيل والقيود في [تقرير الضغط](docs/audits/2026-10-09-pressure-verification.md).

## النشر والتشغيل

التكوين الموجود في المستودع يشغّل الواجهة والخلفية وقاعدة البيانات وRedis وMinIO عبر **Docker Compose على VPS**، معNginx وHTTPS ونطاق فرعي لكل أكاديمية.

1. حدّد إصدارGit نظيفًا، وجهّز إعدادات البيئة وDNS وشهادةTLS التي تشمل نطاقات الأكاديميات.
2. احتفظ بصور وإعدادات الإصدار السابق، وخذ نسخة احتياطية لقاعدة البيانات والتخزين وتحقق منها.
3. حمّل إعدادات بيئة الإنتاج ثم نفّذpreflight؛ تشغيله دون متغيرات البيئة المطلوبة لا يثبت صلاحية النشر.
4. ابنِ صور التشغيل مع بيانات الإصدار، وطبّق الترحيلات، وحدّث خدمات التطبيق.
5. تحقق منhealth وتطابق المصدر والصور والإصدار، ثم أعد فحص ما بعد النشر.

| المتغير | متطلب الإنتاج |
|---|---|
| `JWT_SECRET` | مفتاح قوي لا يقل عن32حرفًا |
| `SSR_PROXY_SECRET` | مفتاح مستقل لا يقل عن32بايت، ومطابق في الواجهة والخلفية لتوقيع هوية الزائر |
| `COOKIE_SECURE` | `true` معHTTPS |
| `REDIS_URL` | اتصال Redis لحدود الطلبات المشتركة |
| `CORS_ORIGIN` / `ROOT_DOMAIN` | النطاقات المصرّح بها ونطاق المنصة |
| `ALLOW_SUPER_ADMIN_BOOTSTRAP` | `false` بعد إنشاء المشرف |
| إعدادات البريد | مزوّد مهيّأ ومختبر عند استخدام التحقق البريدي |

[deploy.sh](deploy.sh) سكربت إعداد ونشر شامل: يثبّت حزمًا ويكتب إعدادات البيئة وNginx. راجعه قبل استخدامه على سيرفر قائم؛ تحديث صور التطبيق لا يستلزم إعادة إعداد السيرفر كله.

### النسخ الاحتياطي والاستعادة

```bash
bash backup.sh
bash scripts/restore.sh /opt/riwaq/backups/riwaq_YYYYMMDD_HHMMSS.dump
```

النسخة تضم قاعدة PostgreSQL وملفات MinIO. يستخدم `backup.sh` تجميد كتابات التطبيق افتراضيًا للحصول على snapshot متوافق، ثم يستأنف الخدمة. الاستعادة إجراء تشغيل يعيد البيانات؛ راجع الخطة واحتفظ بنسخة قبل تنفيذها. إعداد النسخ المشفر خارج السيرفر موضح في [دليل النسخ الخارجي](docs/OFFSITE_BACKUP.md).

## مرجع API

المسارات تحت **`/api/v1`**، باستثناء **`/health`**. تعتمد الجلسات على كوكيزHttpOnly، وتتطلب التعديلات حمايةCSRF، مع سياق الأكاديمية وفحص صلاحيات المستخدم.

| المجموعة | الاستخدام | المصدر |
|---|---|---|
| `/auth` | الدخول والتسجيل والجلسات و2FA | [auth.routes.ts](apps/backend/src/routes/auth.routes.ts) |
| `/admin` | المشرف العام والأكاديميات | [admin.routes.ts](apps/backend/src/routes/admin.routes.ts) |
| `/courses` | الدورات والوحدات والدروس | [course.routes.ts](apps/backend/src/routes/course.routes.ts) |
| `/lessons` | المشاهدة والاختبارات والتفاعل | [lesson.routes.ts](apps/backend/src/routes/lesson.routes.ts) |
| `/payments` | الإيصالات ومراجعة الدفع والاسترداد | [payment.routes.ts](apps/backend/src/routes/payment.routes.ts) |
| `/subscription` | اشتراك الأكاديمية وتجديده | [subscription.routes.ts](apps/backend/src/routes/subscription.routes.ts) |
| `/students` | إدارة الطلاب | [student.routes.ts](apps/backend/src/routes/student.routes.ts) |
| `/uploads` | روابط رفع الملفات والتحقق منها | [upload.routes.ts](apps/backend/src/routes/upload.routes.ts) |
| `/public` | بيانات الأكاديمية والمحتوى العام | [public.routes.ts](apps/backend/src/routes/public.routes.ts) |

ملفات المسارات هي مرجع التفاصيل المحدث، بدل قائمة مختصرة قد تتقادم مع تغيّر واجهات API.

## أدلة المشروع

- [دليل الوكلاء والمطورين](AGENTS.md) — الأوامر والخدمات وإعداد الاختبار.
- [التحقق من الإصدار](docs/RELEASE_VERIFICATION.md) — مصدر البناء وتطابق صور التشغيل وhealth.
- [تقارير الفحص](docs/audits/) — سيناريوهات وتحقق ونشر ونتائج ضغط.
- [سياسات المنصة](docs/policies/) — مستندات السياسات المرتبطة بالمنتج.
- [هوية رِواق](docs/brand-guidelines.md) — الألوان والخط والأصول المعتمدة.

---

<div align="center">
  <sub>رِواق · منصة تعليمية عربية متعددة الأكاديميات<br>© 2026 رِواق — جميع الحقوق محفوظة.</sub>
</div>
