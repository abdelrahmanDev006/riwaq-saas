# 🚀 منصة رِواق التعليمية (Riwaq SaaS)

**منصة رِواق التعليمية** هي منصة سحابية برمجية متكاملة للتعليم الإلكتروني (B2B Multi-Tenant E-Learning SaaS). تتيح للمدرسين المستقلين والأكاديميات والمؤسسات التعليمية إطلاق أكاديمياتهم الخاصة فوراً وتحت نطاقات فرعية مخصصة (مثل: `teacher.riwaq.com`) مع توفير أعلى مستويات الأمان وحماية الفيديوهات من السرقة، وإدارة الطلاب والاختبارات وبوابات الدفع المباشرة.

---

## 💻 التكنولجيات المستخدمة (Tech Stack)

تم بناء المشروع كـ Monorepo منظّم وعالي الأداء باستخدام أفضل التقنيات الحديثة:

### ⚙️ الباك إند (Backend Infrastructure)
- **البيئة والإطار:** Node.js, Express.js (v5)
- **اللغة:** TypeScript بالكامل
- **قاعدة البيانات:** PostgreSQL + Prisma ORM
- **المعمارية:** عزْل الأكاديميات متعدد المستأجرين (Strict Multi-Tenancy Isolation)
- **التخزين السحابي:** AWS S3 / Cloudflare R2 / Local Storage مع توليد روابط بث مشفرة ومؤقتة (Presigned URLs)
- **الأمان والتحقق:** JWT (Access & Refresh Tokens Cookie-based), Helmet, CORS, Rate Limiting, Audit Logging

### 🎨 الفرونت إند (Frontend Application)
- **الإطار:** Next.js 15 (App Router / Turbopack)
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
- Node.js >= 20.x
- PostgreSQL Database
- Redis Server (اختياري للأنشطة)

### 1. تثبيت المشروع
قم باستنسال المستودع وتثبيت المكتبات:
```bash
git clone https://github.com/abdelrahmanDev006/riwaq-saas.git
cd riwaq-saas
npm install
```

### 2. إعداد متغيرات البيئة (Environment Variables)
قم بإنشاء ملف `.env` داخل `apps/backend/` و `packages/database/`:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/riwaq?schema=public"
JWT_SECRET="your_super_secret_jwt_key"
PORT=4000
NODE_ENV="development"

# AWS S3 / Cloudflare R2 Config
AWS_ACCESS_KEY_ID="your_aws_access_key"
AWS_SECRET_ACCESS_KEY="your_aws_secret_key"
AWS_S3_BUCKET="riwaq-storage"
AWS_REGION="us-east-1"
```

### 3. إعداد وتزحيف قاعدة البيانات
```bash
npm run generate -w packages/database
npm run db:push -w packages/database
```

### 4. تشغيل خوادم التطوير
تشغيل الباك إند والفرونت إند معاً:
```bash
npm run dev
```

- **الصفحة الرئيسية للمنصة:** `http://localhost:3000`
- **لوحة المشرف العام:** `http://localhost:3000/admin`
- **لوحة تحكم الأكاديمية:** `http://[subdomain].localhost:3000/dashboard`

---

## 🌍 طريقة النشر (Deployment Strategy)

- **الفرونت إند (Next.js):** يتم نشره على **Vercel** مع تفعيل النطاق الجوكر (`*.riwaq.com`) لمعالجة التوجيه الديناميكي للأكاديميات عند الـ Edge.
- **الباك إند وقاعدة البيانات:** يتم نشره عبر **Docker & Docker Compose** على خادم VPS (Ubuntu) مع **Nginx Reverse Proxy** لدعم رفع الملفات الكبيرة وسرعة الاستجابة.

---

## 📄 الترخيص (License)

جميع الحقوق محفوظة © {new Date().getFullYear()} **منصة رِواق التعليمية**.
