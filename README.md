# 🚀 منصة رِواق التعليمية (Riwaq SaaS)

> **مرجع المشروع المحدّث (2026-11-06):** ابدأ بـ [وثيقة المنتج وسياق الـagents](docs/PRD.md)، ثم [حالة الإنتاج والاختلافات بين النسخ](docs/production-state.md)، و[تعليمات التشغيل](AGENTS.md). بعض الأقسام أدناه تاريخية؛ عند التعارض، ارجع للمراجع المحدّثة والكود/الخدمة الفعلية. التشغيل الحالي عبر Docker وNginx، وأسعار النسخة الشغالة قد تختلف عن ملفات المصدر.

**منصة رِواق** هي منصة سحابية برمجية متكاملة للتعليم الإلكتروني (B2B Multi-Tenant E-Learning SaaS). تتيح للمدرسين المستقلين والأكاديميات والمؤسسات التعليمية إطلاق أكاديمياتهم الخاصة فوراً وتحت نطاقات فرعية مخصصة (مثل: `teacher.riwaq.com`) مع توفير أعلى مستويات الأمان وحماية الفيديوهات من السرقة، وإدارة الطلاب والاختبارات وبوابات الدفع المباشرة.

---

## 💻 التكنولوجيات المستخدمة (Tech Stack)

تم بناء المشروع كـ Monorepo منظّم وعالي الأداء باستخدام أفضل التقنيات الحديثة:

### ⚙️ الباك إند (Backend Infrastructure)
- **البيئة والإطار:** Node.js 20+، Express.js (v5)
- **اللغة:** TypeScript بالكامل
- **قاعدة البيانات:** PostgreSQL 15+ مع Prisma ORM (Migrations)
- **المعمارية:** عزل الأكاديميات متعدد المستأجرين (Strict Multi-Tenancy Isolation)
- **التخزين السحابي:** AWS S3 / Cloudflare R2 / MinIO (في التطوير) مع توليد روابط بث مشفرة ومؤقتة (Presigned URLs)
- **الأمان والتحقق:** JWT (Access & Refresh Tokens Cookie-based)، Helmet، CORS، Rate Limiting (Redis-backed)، Audit Logging
- **المراقبة:** Structured JSON Logging، Sentry للـ Error Tracking، Request ID Tracing

### 🎨 الفرونت إند (Frontend Application)
- **الإطار:** Next.js 16 (App Router / Turbopack)
- **التصميم والتنسيق:** Tailwind CSS v4 مع دعم كامل للغة العربية (Native RTL)
- **لغة التصميم:** Web 3.0 Glassmorphism, Dark Mode عالي الفخامة, خط القاهرة (Cairo Font)
- **جلب البيانات:** Axios مع معالجة التجديد التلقائي للرموز (Token Refresh Interceptor)

---

## ✨ المميزات الرئيسية للمنصة

### 🔒 1. نظام حماية الفيديوهات الفائق ضد التسريب (Anti-Piracy Video Player)
- **العلامة المائية الديناميكية المتحركة:** شريط زجاجي شفاف يضم **اسم الطالب الثلاثي، رقم هاتفه المحمول، وإيميله الشخصي** يتحرك بسلاسة فوق الفيديو لردع وتحديد أي محاولة لتسريب أو تصوير الشاشة بكاميرا خارجية.
- **تكامل ملء الشاشة الكامل (Container Fullscreen):** الحفاظ على ظهور العلامة المائية فوق الفيديو حتى عند تكبير الشاشة بالكامل.
- **حجب تصوير الشاشة:** إيقاف وحجب الفيديو بصفحة أمنية سوداء فور استشعار محاولات لقطات الشاشة (`PrintScreen` أو `Snipping Tool`) أو عند مغادرة النافذة.

### 📝 2. لوحة نتائج وتصحيح اختبارات الطلاب (`/dashboard/quizzes`)
- متابعة كاملة لمجموع درجات الطلاب ونسب الاجتياز الإجمالية لكل كورس.
- شاشة تفاعلية لمراجعة وتصحيح الإجابات المقالية وتعديل نقاط الطالب وحفظ النتيجة فوراً.

### 🏷️ 3. نظام كوبونات الخصم والتجميد المؤقت (`/dashboard/coupons`)
- إمكانية إنشاء كروت وكوبونات خصم بنسبة مئوية أو قيمة ثابتة.
- ميزة **إيقاف/تفعيل الكوبون مؤقتاً (Pause / Activate)** بدون حاجتك لحذفه نهائياً.

### ⚙️ 4. قسم إعدادات المعلم المباشرة (`/dashboard/settings`)
- يتيح للمعلم تعديل اسم أكاديميته، اسمه الشخصي، رقم الهاتف، كلمة المرور، ووسائل استقبال التحويلات المالية المباشرة (Vodafone Cash & InstaPay).

### 💎 5. نظام الباقات و 7-Days Free Trial (`/pricing` & `/dashboard/subscription`)
- دعم 4 باقات رئيسية (**المجانية التجريبية 🎁 | الأساسية ⚡ | الاحترافية PRO 💎 | الشاملة للمؤسسات 👑**).
- تفعيل اشتراك تجريبي تلقائي لمدة 7 أيام عند التسجيل مع نظام تنبيه متقدم بانتهاء الفترة التجريبية وضرورة الترقية.

### 🛡️ 6. مركز قيادة المشرف العام (`/admin`)
- لوحة تحكم مركزية لمالك المنصة (Super Admin) لمتابعة الأكاديميات المسجلة، إحصائيات الاشتراكات، وتجميد/تفعيل أي أكاديمية بضغطة زر.

---

## 🛠️ دليل التشغيل المحلي (Local Development)

### المتطلبات الأساسية
- Node.js >= 20
- PostgreSQL 15+
- Redis Server (مطلوب للـ Rate Limiting في الإنتاج؛ اختياري في التطوير/الاختبارات)

### 1. تثبيت المشروع
```bash
git clone https://github.com/abdelrahmanDev006/riwaq-saas.git
cd riwaq-saas
npm install
```

### 2. إعداد متغيرات البيئة (Environment Variables)
أنشئ ملف `.env` في جذر المشروع:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/riwaq?schema=public"
JWT_SECRET="your_super_secret_jwt_key"
CORS_ORIGIN=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000

# AWS S3 / MinIO (تطوير)
AWS_ACCESS_KEY_ID="minioadmin"
AWS_SECRET_ACCESS_KEY="minioadmin"
AWS_ENDPOINT="http://localhost:9000"
AWS_REGION="us-east-1"
AWS_S3_BUCKET="riwaq-storage-bucket"

# Super Admin Bootstrap
ALLOW_SUPER_ADMIN_BOOTSTRAP=true
SUPER_ADMIN_EMAIL=admin@riwaq.com
SUPER_ADMIN_PASSWORD=AdminPass123!

# Sentry (اختياري)
SENTRY_DSN=""

# Redis (إنتاج)
REDIS_URL="redis://localhost:6379"
```

### 3. إعداد وتحديث قاعدة البيانات
```bash
# توليد Prisma Client
npm run generate -w packages/database

# تطبيق الـ migrations (طريقة الإنتاج الموصى بها)
npm run migrate:deploy -w @riwaq/database

# أو في التطوير: إنشاء migration جديدة من تغييرات الـ schema
npm run migrate:dev -w @riwaq/database
```

### 4. تشغيل خوادم التطوير
```bash
npm run dev
```

- **الصفحة الرئيسية للمنصة:** http://localhost:3000
- **لوحة المشرف العام:** http://localhost:3000/admin
- **لوحة تحكم الأكاديمية:** http://<subdomain>.localhost:3000/dashboard
- **حالة الباك إند:** http://localhost:4000/health

### 5. تشغيل الاختبارات
```bash
npm run test:backend      # 133 اختبار (Node test runner + supertest)
npm run typecheck:backend # فحص الأنواع
npm run lint             # فحص الـ frontend
```

---

## 📡 مرجع الـ API (API Reference)

كل المسارات تحت `/api/v1/` ما عدا `/health`. يتطلب أغلبها هيدر `x-tenant-subdomain` + توكن JWT (Cookie).

### المصادقة (`/api/v1/auth`)
| الطريقة | المسار | الوصف | الدور |
|---------|--------|-------|------|
| POST | `/register` | تسجيل طالب/معلم جديد | عام |
| POST | `/login` | تسجيل الدخول | عام |
| POST | `/logout` | تسجيل الخروج وإبطال التوكن | مستوثق |
| POST | `/refresh` | تجديد Access Token | مستوثق |
| GET | `/me` | بيانات المستخدم الحالي | مستوثق |

### المشرف العام (`/api/v1/admin`)
| الطريقة | المسار | الوصف |
|---------|--------|-------|
| POST | `/login` | دخول Super Admin |
| GET | `/metrics` | إحصائيات المنصة |
| GET | `/tenants` | كل الأكاديميات |
| POST | `/tenants` | إنشاء أكاديمية |
| POST | `/tenants/:id/toggle-status` | تفعيل/إيقاف أكاديمية |
| POST | `/tenants/:id/plan` | تغيير باقة الأكاديمية |
| POST | `/tenants/:id/impersonate` | دخول كمعلم |
| DELETE | `/tenants/:id` | حذف أكاديمية |
| GET/PUT | `/settings` | إعدادات المنصة |

### الكورسات (`/api/v1/courses`)
| الطريقة | المسار | الدور |
|---------|--------|------|
| GET | `/` | استعراض الكورسات |
| POST | `/` | TENANT_ADMIN / INSTRUCTOR |
| GET/PUT/DELETE | `/:courseId` | إدارة كورس |
| POST | `/:courseId/modules` | إنشاء موديول |
| PUT | `/modules/:moduleId` | تعديل موديول |
| POST | `/modules/:moduleId/lessons` | إنشاء درس |
| PUT | `/modules/lessons/:lessonId` | تعديل درس |
| GET | `/:courseId/enrollment-status` | حالة التسجيل |

### الدروس والاختبارات (`/api/v1/lessons`)
| الطريقة | المسار | الوصف |
|---------|--------|-------|
| GET | `/:lessonId/stream-url` | رابط بث مؤقت |
| GET | `/:lessonId/quiz` | اختبار الطالب |
| POST | `/:lessonId/quiz` | حفظ/تعديل اختبار (معلم) |
| POST | `/:lessonId/quiz/submit` | تسليم الإجابات |
| GET | `/quizzes/submissions` | تسليمات الاختبارات (معلم) |
| PATCH | `/quizzes/submissions/:id/grade` | تصحيح يدوي |
| POST/DELETE | `/:lessonId/comments` | التعليقات |
| POST | `/:lessonId/like` | إعجاب |

### الدفعات (`/api/v1/payments`)
| الطريقة | المسار | الدور |
|---------|--------|------|
| GET/PUT | `/settings` | إعدادات الدفع (TENANT_ADMIN) |
| GET | `/pending` | الإيصالات المعلقة (معلم) |
| POST | `/receipts` | إرسال إيصال (STUDENT) |
| POST | `/:id/approve` | اعتماد إيصال (معلم) |
| POST | `/:id/reject` | رفض إيصال (معلم) |
| POST | `/:id/refund` | طلب استرجاع (STUDENT) |
| POST | `/refunds/:id/approve` | اعتماد استرجاع (معلم) |

### الطلاب (`/api/v1/students`)
| الطريقة | المسار | الدور |
|---------|--------|------|
| GET | `/` | استعراض الطلاب (معلم) |
| POST | `/:studentId/toggle-status` | إيقاف/تفعيل طالب |
| PUT/DELETE | `/:studentId` | تعديل/حذف طالب |

### الكوبونات (`/api/v1/coupons`)
| الطريقة | المسار |
|---------|--------|
| POST | `/validate` |
| GET | `/` |
| POST | `/` |
| PATCH | `/:couponId/toggle` |
| DELETE | `/:couponId` |

### الاشتراكات (`/api/v1/subscription`)
| الطريقة | المسار |
|---------|--------|
| GET | `/` |
| GET | `/platform-settings` |
| POST | `/payment` |
| GET | `/payments` |

### أخرى
| المسار | الوصف |
|--------|-------|
| `/api/v1/tenant/*` | إعدادات وإحصائيات الأكاديمية |
| `/api/v1/uploads/*` | روابط رفع الملفات (Presigned URLs) |
| `/api/v1/public/tenants/:subdomain` | صفحة الأكاديمية العامة |
| `/health` | فحص صحة الباك إند |

---

## 🌍 طريقة النشر (Deployment Strategy)

- **الفرونت إند (Next.js):** يتم نشره على **Vercel** مع تفعيل النطاق الجوكر (`*.riwaq.com`) لمعالجة التوجيه الديناميكي للأكاديميات عند الـ Edge.
- **الباك إند وقاعدة البيانات:** يتم نشره عبر **Docker & Docker Compose** على خادم VPS (Ubuntu) مع **Nginx Reverse Proxy** لدعم رفع الملفات الكبيرة وسرعة الاستجابة.
- **الـ Migrations:** تُطبّق عبر `npm run migrate:deploy` قبل الإقلاع.

---

## 📄 الترخيص (License)

جميع الحقوق محفوظة © 2026 **منصة رِواق التعليمية**.
