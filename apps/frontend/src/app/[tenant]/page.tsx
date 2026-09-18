import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BookOpen, Sparkles } from "lucide-react";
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
}: {
  params: Promise<{ tenant: string }>;
}): Promise<Metadata> {
  const { tenant: subdomain } = await params;
  const data = await serverApiGet<PublicTenantResponse>(`/public/tenants/${subdomain}`);

  if (!data) return { title: "الأكاديمية غير موجودة" };

  const { tenant } = data;
  const teacherName = tenant.teacher ? `${tenant.teacher.firstName} ${tenant.teacher.lastName}`.trim() : tenant.name;
  const title = `${tenant.name} | أكاديمية ${teacherName} التعليمية - منصة رِواق`;
  const description = `انضم إلى أكاديمية ${tenant.name} للمعلّم ${teacherName} على منصة رِواق التعليمية. تصفح الكورسات والمحاضرات التعليمية، واختبارات MCQ ومتابعة الدروس أونلاين.`;
  const avatar = resolveStorageUrl(tenant.teacher?.avatarUrl);
  const canonicalUrl = `https://${getTenantHost(subdomain)}`;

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
    ])
  );

  return {
    title,
    description,
    keywords: dynamicKeywords,
    alternates: {
      canonical: canonicalUrl,
    },
    icons: avatar
      ? {
          icon: avatar,
          apple: avatar,
        }
      : undefined,
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: `أكاديمية ${tenant.name}`,
      locale: "ar_EG",
      type: "website",
      images: avatar
        ? [{ url: avatar, width: 800, height: 800, alt: teacherName }]
        : [{ url: `https://${getRootDomain()}/og-image.png`, width: 1200, height: 630, alt: tenant.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: avatar ? [avatar] : [`https://${getRootDomain()}/og-image.png`],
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

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden selection:bg-primary-500/30">
      {/* Schema.org Structured Data for Google Search Indexing */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }}
      />

      <div className="relative z-20">
        <TenantHeader tenantName={tenant.name} teacherAvatar={tenant.teacher?.avatarUrl} />
      </div>

      {/* Hero Section */}
      <section className="w-full pt-10 pb-12 text-center relative z-10 px-6">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Teacher Avatar & Identity Badge */}
          <Reveal>
            <div className="flex flex-col items-center justify-center space-y-3">
              {tenant.teacher?.avatarUrl ? (
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-full p-0.5 border-2 border-primary-600 bg-surface">
                  <img
                    src={resolveStorageUrl(tenant.teacher.avatarUrl)!}
                    alt={`${tenant.teacher.firstName} ${tenant.teacher.lastName}`}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-primary-50 dark:bg-primary-500/10 text-primary-600 font-bold text-2xl md:text-3xl flex items-center justify-center border border-primary-500/20">
                  {tenant.teacher?.firstName ? tenant.teacher.firstName.charAt(0) : tenant.name.charAt(0)}
                </div>
              )}

              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-border-ui bg-surface text-xs font-semibold text-foreground">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                <span>
                  {tenant.teacher ? `المعلم: ${tenant.teacher.firstName} ${tenant.teacher.lastName}`.trim() : `أهلاً بك في ${tenant.name}`}
                </span>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight tracking-tight text-balance">
              اكتشف أحدث المحاضرات
              <span className="block text-primary-600 dark:text-primary-400 mt-1">وطوّر مهاراتك اليوم</span>
            </h1>
          </Reveal>

          <Reveal delay={200}>
            <p className="text-base md:text-lg text-muted max-w-2xl mx-auto font-medium leading-relaxed">
              تصفح قائمة المحاضرات المعتمدة بالأكاديمية وانضم إلى رحلة التعلم والتفوق بكل مرونة وأمان.
            </p>
          </Reveal>

          <Reveal delay={300}>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <div className="rounded-xl border border-border-ui bg-surface flex items-center gap-3.5 px-5 py-3 text-start">
                <div className="w-10 h-10 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] text-muted font-medium">إجمالي المحاضرات</p>
                  <p className="text-lg font-bold text-foreground leading-tight">{tenant.courses.length} محاضرة</p>
                </div>
              </div>
              <div className="rounded-xl border border-border-ui bg-surface flex items-center gap-3.5 px-5 py-3 text-start">
                <div className="w-10 h-10 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] text-muted font-medium">وصول مستمر</p>
                  <p className="text-lg font-bold text-foreground leading-tight">مشاهدة آمنة ومحمية</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Courses Grid Section */}
      <section id="courses" className="w-full max-w-7xl mx-auto px-6 pt-6 pb-16 scroll-mt-24 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border-ui">
          <Reveal>
            <div>
              <p className="text-xs font-semibold tracking-wider text-primary-600 dark:text-primary-400 mb-1">المكتبة الأكاديمية</p>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground">المحاضرات والدورات المتاحة</h2>
              <p className="text-sm text-muted font-medium mt-1">اختر المحاضرة المناسبة وابدأ في التعلم فوراً</p>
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
          <div className="bg-surface border border-border-ui rounded-xl p-12 text-center flex flex-col items-center justify-center mt-8">
            <div className="w-14 h-14 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center mb-4">
              <BookOpen className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">لا توجد محاضرات منشورة حالياً</h3>
            <p className="text-muted font-medium text-sm max-w-md">
              يقوم المعلم بإعداد المحاضرات وتحديثها حالياً. يرجى زيارة الصفحة لاحقاً لاستكشاف المحتوى الجديد.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
