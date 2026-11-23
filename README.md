<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/frontend/public/brand/riwaq-wordmark-inverse.svg">
    <img src="apps/frontend/public/brand/riwaq-wordmark.svg" alt="رِواق" width="144">
  </picture>

<h1>رِواق | Riwaq</h1>

<p>منصة تعليمية عربية تمكّن المدرسين والأكاديميات من نشر الدروس، وبيع الكورسات، ومتابعة الطلاب على نطاق خاص بكل أكاديمية.</p>

[الموقع الرسمي](https://riwaq-academy.org) · [فرع الإصدار](https://github.com/abdelrahmanDev006/riwaq-saas/tree/codex/security-hardening) · [وثيقة المنتج](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/docs/PRD.md) · [دليل المساهمة والتشغيل](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/AGENTS.md)

</div>

---

## ماذا تقدّم رِواق؟

| الدور | ما يمكنه فعله |
| --- | --- |
| **صاحب الأكاديمية** | تخصيص الأكاديمية، وتنظيم الكورسات والوحدات، وتسعير الكورس أو الوحدة وفق الباقة، ومراجعة الإيصالات، ومتابعة التقارير. |
| **المعلّم المساعد** | إدارة المهام التي يفوّضها صاحب الأكاديمية، مثل المحتوى أو الاختبارات أو الدعم، وفق الصلاحيات الممنوحة. |
| **الطالب** | التسجيل في أكاديميته، وشراء المحتوى المتاح، ودراسة الدروس وإكمال الاختبارات ومتابعة التقدّم. |
| **إدارة رِواق** | إدارة الأكاديميات والباقات وطلبات الاشتراك والدعم من لوحة الإدارة المركزية. |

مدفوعات الكورسات تصل إلى المدرّس عبر وسيلة التحويل التي يحدّدها، ويرفع الطالب الإيصال للاعتماد. عند أرشفة كورس أو انتهاء اشتراك الأكاديمية، تحتفظ الاشتراكات القائمة بحق الوصول إلى المحتوى المشترى وفق سياسة المنصة. تتوفر تجربة مدتها سبعة أيام، وتختلف حدود النشر والطلاب والميزات حسب الباقة.

## بنية المشروع

| المسار | المسؤولية |
| --- | --- |
| [`apps/frontend`](https://github.com/abdelrahmanDev006/riwaq-saas/tree/codex/security-hardening/apps/frontend) | واجهة عربية RTL مبنية بـ Next.js وReact وTailwind CSS. |
| [`apps/backend`](https://github.com/abdelrahmanDev006/riwaq-saas/tree/codex/security-hardening/apps/backend) | واجهة Express وTypeScript للمصادقة والأكاديميات والمحتوى والمدفوعات. |
| [`packages/database`](https://github.com/abdelrahmanDev006/riwaq-saas/tree/codex/security-hardening/packages/database) | مخطّط PostgreSQL وترحيلات Prisma وعميل قاعدة البيانات المشترك. |
| [`deploy`](https://github.com/abdelrahmanDev006/riwaq-saas/tree/codex/security-hardening/deploy) | إعدادات حسابات التشغيل والمراقبة في الإنتاج. |

يستخدم النشر Redis لحدود الطلبات وMinIO لتخزين الملفات. تُحمى جلسات الإدارة بملفات Cookies من نوع HttpOnly، وتحتاج العمليات الإدارية الحساسة إلى تأكيد بمفتاح مرور. يستخدم المحتوى الخاص روابط مؤقتة بعد التحقّق من الصلاحية، ويدعم مشغّل الفيديو علامة مائية.

## التشغيل محليًا

**المتطلبات** Node.js 22، وnpm، وPostgreSQL 15 أو أحدث. شغّل Redis إذا استخدمت إعداد `REDIS_URL` الافتراضي في قالب البيئة.

```bash
git clone --branch codex/security-hardening https://github.com/abdelrahmanDev006/riwaq-saas.git
cd riwaq-saas
npm ci
cp .env.example .env
```

أنشئ قاعدة تطوير محلية واضبط `DATABASE_URL` في [قالب البيئة](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/.env.example) المنسوخ إلى `.env`. ولّد قيمة عشوائية لـ`JWT_SECRET` باستخدام `openssl rand -hex 48`، واحتفظ بالإعدادات الفعلية محليًا.

```bash
npm run generate:database
node --env-file=.env ./node_modules/prisma/build/index.js migrate deploy \
  --schema packages/database/prisma/schema.prisma
npm run dev
```

| الخدمة | العنوان المحلي |
| --- | --- |
| الواجهة | [localhost:3000](http://localhost:3000) |
| الإدارة | [localhost:3000/admin](http://localhost:3000/admin) |
| أكاديمية محلية | `http://<academy>.localhost:3000` |
| فحص حالة الخادم | [localhost:4000/health](http://localhost:4000/health) |

## التحقق قبل الإصدار

```bash
npm run typecheck:backend
npm run lint
npm run build:frontend
npm run test:ui -w frontend
npm run test:backend
```

اختبارات الخادم تنشئ بيانات اختبار وتحذفها. اضبط `TEST_DATABASE_URL` على قاعدة PostgreSQL مخصصة للاختبار قبل تشغيلها.

## مراجع المشروع

- [وثيقة المنتج](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/docs/PRD.md) تشرح الأدوار، والصلاحيات، والمدفوعات، وسياسة الوصول إلى المحتوى.
- [دليل المساهمة والتشغيل](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/AGENTS.md) يتناول الأوامر والاختبارات وبنية المستودع.
- [حالة الإنتاج](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/docs/production-state.md) توثّق الإصدارات والاختلافات بين بيئات التشغيل.
- [تشغيل الإنتاج](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/deploy/runtime/README.md) يشرح حسابات التشغيل والترحيلات والنسخ الاحتياطي.
- [دليل الهوية](https://github.com/abdelrahmanDev006/riwaq-saas/blob/codex/security-hardening/docs/brand-guidelines.md) يوضّح استخدام الشعار والألوان وتجربة الواجهة العربية.
