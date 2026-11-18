import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  Sparkles,
  ShieldCheck,
  ArrowLeft,
  GraduationCap,
  Video,
  FileText,
  MessageSquare,
  Zap,
  Award,
  Laptop,
  Headphones,
  ChevronDown,
} from "lucide-react";
import CourseCatalogue from "../../components/CourseCatalogue";
import TenantHeader from "../../components/TenantHeader";
import Reveal from "../../components/Reveal";
import { serverApiGet } from "../../lib/serverApi";
import { resolveStorageUrl } from "../../lib/storage";
import { safeJsonLd } from "@/lib/jsonLd";
import { getTenantHost, getRootDomain } from "@/lib/tenantUrl";

type PublicCourse = {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  price: number | string;
  avgRating?: number | null;
  ratingCount?: number;
};

type PublicTenantResponse = {
  tenant: {
    name: string;
    subdomain: string;
    metaTitle?: string | null;
    metaDescription?: string | null;
    teacher?: {
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    } | null;
    courses: PublicCourse[];
  };
};

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { tenant: subdomain } = await params;
  const data = await serverApiGet<PublicTenantResponse>(`/public/tenants/${subdomain}`);

  if (!data) return { title: "الأكاديمية غير موجودة" };

  const { tenant } = data;
  const teacherName = tenant.teacher ? `${tenant.teacher.firstName} ${tenant.teacher.lastName}`.trim() : tenant.name;
  const defaultTitle = `${tenant.name} | أكاديمية ${teacherName} التعليمية - منصة رِواق`;
  const defaultDescription = `انضم إلى أكاديمية ${tenant.name} للمعلّم ${teacherName} على منصة رِواق التعليمية. تصفح الكورسات والمحاضرات التعليمية، واختبارات MCQ ومتابعة الدروس أونلاين.`;
  const title = tenant.metaTitle?.trim() || defaultTitle;
  const description = tenant.metaDescription?.trim() || defaultDescription;
  const avatar = resolveStorageUrl(tenant.teacher?.avatarUrl);
  const canonicalUrl = `https://${getTenantHost(subdomain)}`;

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  let ogUrl = canonicalUrl;
  if (resolvedSearchParams && Object.keys(resolvedSearchParams).length > 0) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(resolvedSearchParams)) {
      if (Array.isArray(v)) {
        v.forEach((val) => sp.append(k, val));
      } else if (typeof v === "string") {
        sp.append(k, v);
      }
    }
    const q = sp.toString();
    if (q) {
      ogUrl = `${canonicalUrl}?${q}`;
    }
  }

  const isPng = avatar?.toLowerCase().includes(".png");
  const avatarType = isPng ? "image/png" : "image/jpeg";
  const avatarVersion = encodeURIComponent(
    tenant.teacher?.avatarUrl ? tenant.teacher.avatarUrl.slice(-12) : "1"
  );
  const avatarProxyUrl = avatar
    ? `${canonicalUrl}/api/avatar/${subdomain}?v=${avatarVersion}`
    : null;

  const dynamicKeywords = Array.from(
    new Set([
      teacherName,
      `مستر ${teacherName}`,
      `الأستاذ ${teacherName}`,
      `الاستاذ ${teacherName}`,
      `معلم ${teacherName}`,
      tenant.name,
      `أكاديمية ${tenant.name}`,
      `اكاديمية ${tenant.name}`,
      `منصة ${tenant.name}`,
      `موقع ${tenant.name}`,
      subdomain,
      "شرح اونلاين",
      "منصة تعليمية",
      "ثانوية عامة",
      "كورسات اونلاين",
      "محاضرات تعليمية",
      "امتحانات اونلاين",
      "مذكرات وملخصات",
      "منصة رِواق",
      "riwaq",
      ...tenant.courses.map((c) => c.title),
      ...tenant.courses.map((c) => `كورس ${c.title}`),
      ...tenant.courses.map((c) => `شرح ${c.title}`),
    ].filter(Boolean))
  );

  return {
    title: { absolute: title },
    description,
    keywords: dynamicKeywords,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        ar: canonicalUrl,
        "ar-EG": canonicalUrl,
        "x-default": canonicalUrl,
      },
    },
    icons: avatar
      ? {
          icon: [{ url: avatar }],
          shortcut: avatar,
          apple: [{ url: avatar }],
        }
      : undefined,
    openGraph: {
      title,
      description,
      url: ogUrl,
      siteName: `أكاديمية ${tenant.name}`,
      locale: "ar_EG",
      type: "website",
      images: avatar
        ? [
            {
              url: avatarProxyUrl || avatar,
              secureUrl: avatarProxyUrl || avatar,
              width: 500,
              height: 500,
              alt: teacherName,
              type: avatarType,
            },
            {
              url: avatar,
              secureUrl: avatar,
              width: 500,
              height: 500,
              alt: teacherName,
              type: avatarType,
            },
          ]
        : [
            {
              url: `https://${getRootDomain()}/og-image.png`,
              secureUrl: `https://${getRootDomain()}/og-image.png`,
              width: 1200,
              height: 630,
              alt: tenant.name,
              type: "image/png",
            },
          ],
    },
    twitter: {
      card: avatar ? "summary" : "summary_large_image",
      title,
      description,
      images: avatar ? [avatarProxyUrl || avatar] : [`https://${getRootDomain()}/og-image.png`],
    },
  };
}

export default async function TenantLandingPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const resolvedParams = await params;
  const subdomain = resolvedParams.tenant;

  // Protected namespaces
  if (subdomain === "admin" || subdomain === "api" || subdomain === "www") {
    notFound();
  }

  const data = await serverApiGet<PublicTenantResponse>(`/public/tenants/${subdomain}`);

  if (!data) {
    notFound();
  }

  const { tenant } = data;
  const teacherName = tenant.teacher ? `${tenant.teacher.firstName} ${tenant.teacher.lastName}`.trim() : tenant.name;
  const avatar = resolveStorageUrl(tenant.teacher?.avatarUrl);
  const tenantUrl = `https://${getTenantHost(tenant.subdomain)}`;

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: `${tenant.name} - ${teacherName}`,
      url: tenantUrl,
      description: `الأكاديمية التعليمية للمعلّم ${teacherName} على منصة رِواق`,
      inLanguage: "ar",
    },
    {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: tenant.name,
      alternateName: `أكاديمية ${teacherName}`,
      description: `الأكاديمية التعليمية للمعلّم ${teacherName} على منصة رِواق`,
      url: tenantUrl,
      logo: avatar || undefined,
      founder: tenant.teacher
        ? {
            "@type": "Person",
            name: teacherName,
            image: avatar || undefined,
            jobTitle: "معلم ومحاضر",
          }
        : undefined,
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: `كورسات ومحاضرات ${tenant.name}`,
        itemListElement: tenant.courses.map((course, idx) => ({
          "@type": "Course",
          position: idx + 1,
          name: course.title,
          description: course.description || `شرح ومحاضرات ${course.title}`,
          url: `${tenantUrl}/courses/${course.id}`,
          provider: {
            "@type": "EducationalOrganization",
            name: tenant.name,
            url: tenantUrl,
          },
          offers: {
            "@type": "Offer",
            price: Number(course.price) || 0,
            priceCurrency: "EGP",
            availability: "https://schema.org/InStock",
          },
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "منصة رِواق",
          item: `https://${getRootDomain()}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: tenant.name,
          item: tenantUrl,
        },
      ],
    },
  ];

  const currentYear = new Date().getFullYear();

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-12 overflow-x-hidden selection:bg-primary-500/20">
      {/* Schema.org Structured Data for Google Search Indexing */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }}
      />

      <div className="relative z-20">
        <TenantHeader tenantName={tenant.name} teacherAvatar={tenant.teacher?.avatarUrl} />
      </div>

      {/* 1. HERO SECTION: Calming, Eye-Comfortable, Student-First */}
      <section className="w-full pt-12 pb-16 sm:pt-16 sm:pb-20 text-center relative z-10 px-5 sm:px-6 bg-surface/50 border-b border-border-ui">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Teacher Identity Presentation */}
          <Reveal>
            <div className="flex flex-col items-center justify-center space-y-3.5">
              <div className="relative">
                {tenant.teacher?.avatarUrl ? (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 border-2 border-primary-500/40 bg-surface shadow-xs">
                    <img
                      src={resolveStorageUrl(tenant.teacher.avatarUrl)!}
                      alt={teacherName}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-primary-50 dark:bg-primary-500/10 text-primary-600 font-black text-3xl sm:text-4xl flex items-center justify-center border-2 border-primary-500/30 shadow-xs">
                    {tenant.teacher?.firstName ? tenant.teacher.firstName.charAt(0) : tenant.name.charAt(0)}
                  </div>
                )}
                <div className="absolute -bottom-1 -start-1 bg-emerald-600 text-white rounded-full p-1.5 shadow-sm" title="معلم معتمد وموثق">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-border-ui bg-surface text-xs font-bold text-foreground">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                <span>
                  {tenant.teacher ? `الأستاذ ${tenant.teacher.firstName} ${tenant.teacher.lastName}`.trim() : `أكاديمية ${tenant.name}`}
                </span>
                <span className="text-muted font-normal">| المنصة التعليمية الرسمية</span>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-foreground leading-[1.2] tracking-tight text-balance">
              {tenant.name}
              <span className="block text-primary-600 dark:text-primary-400 mt-2 font-black text-2xl sm:text-4xl lg:text-5xl">
                طريقك إلى الفهم والتفوق مع الأستاذ {teacherName}
              </span>
            </h1>
          </Reveal>

          <Reveal delay={150}>
            <p className="text-base sm:text-lg text-muted max-w-2xl mx-auto font-normal leading-relaxed text-pretty">
              منصتك التعليمية المتكاملة مع الأستاذ {teacherName}. شروحات تفاعلية مبسطة، واجبات وامتحانات فورية، ومتابعة دراسية مستمرة من أي مكان وفي أي وقت.
            </p>
          </Reveal>

          {/* Direct Student Actions */}
          <Reveal delay={200}>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="#courses"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm sm:text-base shadow-sm transition-colors min-h-[48px]"
              >
                <span>استكشف المحاضرات والدروس</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
              </a>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground font-bold text-sm sm:text-base transition-colors min-h-[48px]"
              >
                <GraduationCap className="w-4 h-4 text-primary-600" />
                <span>تسجيل الدخول / حسابي</span>
              </Link>
            </div>
          </Reveal>

          {/* Calming Quick Student Badges Strip */}
          <Reveal delay={250}>
            <div className="pt-6 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 max-w-3xl mx-auto text-start">
              <div className="rounded-2xl border border-border-ui bg-surface p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground leading-tight">{tenant.courses.length} محاضرة</p>
                  <p className="text-[11px] text-muted font-medium mt-0.5">متاحة ومحدثة</p>
                </div>
              </div>

              <div className="rounded-2xl border border-border-ui bg-surface p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground leading-tight">مشاهدة سلسة</p>
                  <p className="text-[11px] text-muted font-medium mt-0.5">بأعلى جودة HD</p>
                </div>
              </div>

              <div className="rounded-2xl border border-border-ui bg-surface p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground leading-tight">مذكرات PDF</p>
                  <p className="text-[11px] text-muted font-medium mt-0.5">جاهزة للطباعة</p>
                </div>
              </div>

              <div className="rounded-2xl border border-border-ui bg-surface p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground leading-tight">إجابة الأسئلة</p>
                  <p className="text-[11px] text-muted font-medium mt-0.5">متابعة مستمرة</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 2. HOW TO START: 3-Step Student Roadmap */}
      <section className="w-full py-16 sm:py-20 border-b border-border-ui bg-background relative z-10 px-5 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
            <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
              رحلتك التعليمية معنا
            </p>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              كيف تبدأ التعلم والمذاكرة في 3 خطوات؟
            </h2>
            <p className="text-sm text-muted font-medium leading-relaxed">
              خطوات سهلة ومباشرة صُممت لتنطلق في رحلة التفوق بدون أي تشتت أو تعقيد.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-border-ui bg-surface p-7 text-start space-y-4">
              <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center font-black text-lg shadow-xs">
                1
              </div>
              <h3 className="text-lg font-bold text-foreground">
                أنشئ حسابك في ثوانٍ
              </h3>
              <p className="text-sm text-muted leading-relaxed font-medium">
                سجّل بياناتك الأساسية ورقم هاتفك بخطوات سريعة لحفظ تقدمك ومتابعة درجاتك.
              </p>
            </div>

            <div className="rounded-2xl border border-border-ui bg-surface p-7 text-start space-y-4">
              <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center font-black text-lg shadow-xs">
                2
              </div>
              <h3 className="text-lg font-bold text-foreground">
                اختر المحاضرة أو الكورس
              </h3>
              <p className="text-sm text-muted leading-relaxed font-medium">
                تصفح قائمة المحاضرات واطلع على ملخص كل درس ومذكراته المرفقة بكل وضوح.
              </p>
            </div>

            <div className="rounded-2xl border border-border-ui bg-surface p-7 text-start space-y-4">
              <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center font-black text-lg shadow-xs">
                3
              </div>
              <h3 className="text-lg font-bold text-foreground">
                ذاكر وتدرّب وحقق هدفك
              </h3>
              <p className="text-sm text-muted leading-relaxed font-medium">
                شاهد الشرح بجودة فائقة، حل التمارين التفاعلية، واسأل المعلم عن أي فكرة غير واضحة.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. COURSES CATALOGUE SECTION */}
      <section id="courses" className="w-full max-w-7xl mx-auto px-5 sm:px-6 py-16 sm:py-20 scroll-mt-20 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border-ui">
          <Reveal>
            <div>
              <p className="text-xs font-black tracking-wider text-primary-600 dark:text-primary-400 mb-1">
                المكتبة الأكاديمية
              </p>
              <h2 className="text-2xl sm:text-3xl font-black text-foreground">
                المحاضرات والدورات المتاحة
              </h2>
              <p className="text-sm text-muted font-medium mt-1">
                اختر المحاضرة المناسبة وابدأ في المذاكرة والتدريب العملي فوراً
              </p>
            </div>
          </Reveal>
        </div>

        {tenant.courses.length > 0 ? (
          <CourseCatalogue
            subdomain={subdomain}
            initialCourses={tenant.courses}
            initialTotal={tenant.courses.length}
          />
        ) : (
          <div className="bg-surface border border-border-ui rounded-2xl p-14 text-center flex flex-col items-center justify-center mt-8">
            <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center mb-4">
              <BookOpen className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">لا توجد محاضرات منشورة حالياً</h3>
            <p className="text-muted font-medium text-sm max-w-md leading-relaxed">
              يقوم المعلم بإعداد المحاضرات وتحديث بنك الأسئلة حالياً. يرجى زيارة الصفحة قريباً للاطلاع على كل جديد.
            </p>
          </div>
        )}
      </section>

      {/* 4. WHY STUDY HERE: 4 Student Focus Advantages */}
      <section className="w-full py-16 sm:py-20 border-y border-border-ui bg-surface/30 relative z-10 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-2">
            <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
              بيئة تعليمية مريحة
            </p>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              لماذا يفضل الطلاب التعلم في هذه الأكاديمية؟
            </h2>
            <p className="text-sm text-muted font-medium leading-relaxed">
              حرصنا على توفير كل ما تحتاجه للتركيز الكامل والتفوق دون أي معوقات تقنية.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-2xl border border-border-ui bg-surface p-6 space-y-3.5">
              <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-foreground">سرعة وسلاسة المشاهدة</h3>
              <p className="text-xs sm:text-sm text-muted leading-relaxed font-medium">
                سيرفرات فائقة السرعة تتكيف مع سرعة اتصالك لتشاهد محاضراتك بدون توقف حتى مع شبكات الهاتف الضعيفة.
              </p>
            </div>

            <div className="rounded-2xl border border-border-ui bg-surface p-6 space-y-3.5">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-foreground">امتحانات وتصحيح فوري</h3>
              <p className="text-xs sm:text-sm text-muted leading-relaxed font-medium">
                اختبارات تفاعلية بعد كل محاضرة تقيس استيعابك بنظام البابل شيت مع إظهار الإجابات والحلول النموذجية فوراً.
              </p>
            </div>

            <div className="rounded-2xl border border-border-ui bg-surface p-6 space-y-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Laptop className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-foreground">من أي جهاز وفي أي وقت</h3>
              <p className="text-xs sm:text-sm text-muted leading-relaxed font-medium">
                المنصة متوافقة تماماً مع الهاتف المحمول، التابلت، والكمبيوتر لتذاكر بالأسلوب الذي يناسب جدولك اليومي.
              </p>
            </div>

            <div className="rounded-2xl border border-border-ui bg-surface p-6 space-y-3.5">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <Headphones className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-foreground">دعم ومتابعة مستمرة</h3>
              <p className="text-xs sm:text-sm text-muted leading-relaxed font-medium">
                فريق دعم فني وأكاديمي متواجد لمساعدتك في أي استفسار حول المحتوى أو تفعيل الاشتراكات دون تأخير.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. STUDENT FAQ ACCORDION */}
      <section className="w-full py-16 sm:py-20 border-b border-border-ui bg-background relative z-10 px-5 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
              إجابات لاستفساراتك
            </p>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              الأسئلة الأكثر شيوعاً بين الطلاب
            </h2>
            <p className="text-sm text-muted font-medium leading-relaxed">
              كل ما قد تحتاج لمعرفته حول طريقة الاشتراك، المشاهدة، والتفاعل مع الدروس.
            </p>
          </div>

          <div className="space-y-3.5">
            <details className="group rounded-2xl border border-border-ui bg-surface p-5 transition-colors open:border-primary-500/40">
              <summary className="flex items-center justify-between cursor-pointer list-none font-bold text-foreground text-sm sm:text-base">
                <span>كيف يمكنني الاشتراك في محاضرة أو كورس بالأكاديمية؟</span>
                <ChevronDown className="w-5 h-5 text-muted transition-transform group-open:rotate-180 shrink-0" />
              </summary>
              <div className="pt-3 text-muted text-xs sm:text-sm leading-relaxed border-t border-border-ui mt-3 font-medium">
                اختر المحاضرة التي تريدها من قسم المحاضرات، ثم اضغط على زر "اشتراك / شراء". يمكنك إتمام الاشتراك عبر بوابات الدفع الإلكترونية المعتمدة أو باستخدام كود شحن مخصص، ويتم فتح المحتوى فوراً في حسابك.
              </div>
            </details>

            <details className="group rounded-2xl border border-border-ui bg-surface p-5 transition-colors open:border-primary-500/40">
              <summary className="flex items-center justify-between cursor-pointer list-none font-bold text-foreground text-sm sm:text-base">
                <span>هل المحاضرات مسجلة وهل يمكنني إعادتها أكثر من مرة؟</span>
                <ChevronDown className="w-5 h-5 text-muted transition-transform group-open:rotate-180 shrink-0" />
              </summary>
              <div className="pt-3 text-muted text-xs sm:text-sm leading-relaxed border-t border-border-ui mt-3 font-medium">
                نعم، جميع المحاضرات مسجلة بجودة عالية ومتاحة في حسابك لتشاهدها وتعيدها بالقدر الذي تريده طوال فترة اشتراكك، لتتمكن من المراجعة والتثبيت في أي وقت.
              </div>
            </details>

            <details className="group rounded-2xl border border-border-ui bg-surface p-5 transition-colors open:border-primary-500/40">
              <summary className="flex items-center justify-between cursor-pointer list-none font-bold text-foreground text-sm sm:text-base">
                <span>هل أحتاج لتنزيل تطبيقات خاصة لتشغيل المحاضرات؟</span>
                <ChevronDown className="w-5 h-5 text-muted transition-transform group-open:rotate-180 shrink-0" />
              </summary>
              <div className="pt-3 text-muted text-xs sm:text-sm leading-relaxed border-t border-border-ui mt-3 font-medium">
                لا داعي لتحميل أي برامج، فالمنصة تعمل بشكل خفيف وسلس عبر متصفح الهاتف أو الكمبيوتر مباشرة مع توفير كامل لمميزات ملء الشاشة والتحكم في سرعة العرض.
              </div>
            </details>

            <details className="group rounded-2xl border border-border-ui bg-surface p-5 transition-colors open:border-primary-500/40">
              <summary className="flex items-center justify-between cursor-pointer list-none font-bold text-foreground text-sm sm:text-base">
                <span>ماذا أفعل إذا واجهت سؤالاً لم أفهمه أثناء المذاكرة؟</span>
                <ChevronDown className="w-5 h-5 text-muted transition-transform group-open:rotate-180 shrink-0" />
              </summary>
              <div className="pt-3 text-muted text-xs sm:text-sm leading-relaxed border-t border-border-ui mt-3 font-medium">
                يوجد صندوق للتعليقات والأسئلة أسفل كل درس، يمكنك كتابة استفسارك فيه وسيقوم الأستاذ أو فريق المساعدين بالرد عليك وتقديم الشرح الكافي حتى تثبت الفكرة.
              </div>
            </details>
          </div>
        </div>
      </section>

      {/* 6. STUDENT REASSURANCE & SUPPORT CTA BANNER */}
      <section className="w-full py-14 sm:py-16 bg-surface/50 border-b border-border-ui text-center relative z-10 px-5 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-4">
          <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
            نحن هنا لمساعدتك
          </p>
          <h2 className="text-2xl sm:text-3xl font-black text-foreground">
            جاهز لبدء رحلة التفوق والدرجة النهائية؟
          </h2>
          <p className="text-sm text-muted font-medium max-w-xl mx-auto leading-relaxed">
            انضم الآن وابدأ بمشاهدة الدروس التمهيدية وحل التدريبات لتصل إلى أعلى مستوى دراسي.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#courses"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm shadow-xs transition-colors min-h-[44px]"
            >
              <span>تصفح المحاضرات الآن</span>
              <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
            </a>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground font-bold text-sm transition-colors min-h-[44px]"
            >
              <span>تسجيل الدخول</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 7. ACADEMY FOOTER */}
      <footer className="w-full pt-10 pb-6 text-center text-xs text-muted relative z-10 px-5 sm:px-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-border-ui">
          <div className="flex items-center gap-2.5">
            {tenant.teacher?.avatarUrl ? (
              <img
                src={resolveStorageUrl(tenant.teacher.avatarUrl)!}
                alt={tenant.name}
                className="w-7 h-7 rounded-full object-cover border border-border-ui shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-primary-600 text-white font-bold text-xs flex items-center justify-center">
                {tenant.name.charAt(0)}
              </div>
            )}
            <span className="font-bold text-foreground text-sm">{tenant.name}</span>
          </div>

          <div className="flex items-center gap-6 font-semibold">
            <Link href="/" className="hover:text-foreground transition-colors">
              الرئيسية
            </Link>
            <a href="#courses" className="hover:text-foreground transition-colors">
              المحاضرات
            </a>
            <Link href="/login" className="hover:text-foreground transition-colors">
              تسجيل الدخول
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 max-w-5xl mx-auto text-muted">
          <p>
            جميع الحقوق محفوظة © {currentYear} {tenant.name}
          </p>
          <p className="flex items-center gap-1">
            <span>مشغّل بواسطة منصة</span>
            <span className="font-bold text-primary-600 dark:text-primary-400">رِواق</span>
            <span>التعليمية الذكية</span>
          </p>
        </div>
      </footer>
    </main>
  );
}
