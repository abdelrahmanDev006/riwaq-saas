import { notFound } from "next/navigation";
import type { Metadata } from "next";
import EnrollmentCheckout from "../../../../components/EnrollmentCheckout";
import CourseCurriculum from "../../../../components/CourseCurriculum";
import CourseReviews from "../../../../components/CourseReviews";
import TenantHeader from "../../../../components/TenantHeader";
import Link from "next/link";
import { serverApiGet } from "../../../../lib/serverApi";
import { resolveStorageUrl } from "../../../../lib/storage";
import { safeJsonLd } from "@/lib/jsonLd";
import { getTenantHost, getRootDomain } from "@/lib/tenantUrl";

type PublicCourseResponse = {
  tenant: {
    name: string;
    subdomain: string;
  };
  course: {
    id: string;
    title: string;
    description: string | null;
    thumbnailUrl: string | null;
    price: number | string;
    avgRating?: number | null;
    ratingCount?: number;
    modules: CourseModule[];
  };
};

type CourseModule = {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
};

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  isFreePreview: boolean;
  order: number;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; courseId: string }>;
}): Promise<Metadata> {
  const { tenant: subdomain, courseId } = await params;
  const data = await serverApiGet<PublicCourseResponse>(`/public/tenants/${subdomain}/courses/${courseId}`);

  if (!data) {
    return { title: "الدورة غير موجودة" };
  }

  const { course, tenant } = data;
  const title = `كورس ${course.title} | ${tenant.name} - منصة رِواق`;
  const description = course.description || `سجل الآن في كورس ${course.title} في أكاديمية ${tenant.name} على منصة رِواق التعليمية. شروحات عالية الجودة واختبارات تفاعلية.`;
  const thumbnail = resolveStorageUrl(course.thumbnailUrl);
  const canonicalUrl = `https://${getTenantHost(subdomain)}/courses/${courseId}`;

  const dynamicKeywords = Array.from(
    new Set([
      course.title,
      `كورس ${course.title}`,
      `محاضرة ${course.title}`,
      `شرح ${course.title}`,
      `امتحان ${course.title}`,
      tenant.name,
      `أكاديمية ${tenant.name}`,
      `منصة ${tenant.name}`,
      "تعليم إلكتروني",
      "شرح أونلاين",
      "منصة رِواق",
      "riwaq",
      ...course.modules.map((m) => m.title),
      ...course.modules.map((m) => `وحدة ${m.title}`),
    ])
  );

  return {
    title,
    description,
    keywords: dynamicKeywords,
    alternates: {
      canonical: canonicalUrl,
    },
    icons: thumbnail
      ? {
          icon: thumbnail,
          apple: thumbnail,
        }
      : undefined,
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: `أكاديمية ${tenant.name}`,
      locale: "ar_EG",
      type: "website",
      images: thumbnail
        ? [{ url: thumbnail, width: 1200, height: 630, alt: course.title }]
        : [{ url: `https://${getRootDomain()}/og-image.png`, width: 1200, height: 630, alt: course.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: thumbnail ? [thumbnail] : [`https://${getRootDomain()}/og-image.png`],
    },
  };
}

export default async function CourseDetailsPage({
  params,
}: {
  params: Promise<{ tenant: string; courseId: string }>;
}) {
  const { tenant: subdomain, courseId } = await params;
  const data = await serverApiGet<PublicCourseResponse>(`/public/tenants/${subdomain}/courses/${courseId}`);

  if (!data) {
    notFound();
  }

  const { tenant, course } = data;
  const firstLessonId = course.modules[0]?.lessons[0]?.id;
  const totalLessons = course.modules.reduce((acc, moduleItem) => acc + (moduleItem.lessons?.length || 0), 0);
  const totalModules = course.modules.length;
  const thumbnail = resolveStorageUrl(course.thumbnailUrl);
  const tenantUrl = `https://${getTenantHost(tenant.subdomain)}`;
  const courseUrl = `${tenantUrl}/courses/${course.id}`;
  const hasRating = !!(course.ratingCount && Number(course.ratingCount) > 0 && course.avgRating);

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Course",
      name: course.title,
      description: course.description || `كورس ومحاضرات ${course.title}`,
      url: courseUrl,
      image: thumbnail || undefined,
      inLanguage: "ar",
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
        url: courseUrl,
      },
      ...(hasRating
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: String(course.avgRating),
              bestRating: "5",
              worstRating: "1",
              ratingCount: String(course.ratingCount),
            },
          }
        : {}),
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: "online",
        courseWorkload: `PT${Math.max(1, totalLessons * 45)}M`,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "الرئيسية",
          item: tenantUrl,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "المحاضرات",
          item: `${tenantUrl}#courses`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: course.title,
          item: courseUrl,
        },
      ],
    },
  ];

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden selection:bg-primary-500/30">
      {/* Schema.org Course & Breadcrumb Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }}
      />
      {/* Mesh Gradients Background */}
      <div className="absolute inset-0 z-0 bg-mesh opacity-30 dark:opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(at 0% 0%, rgba(58, 163, 108, 0.14) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(226, 101, 59, 0.12) 0px, transparent 50%)' }}></div>
      <div className="absolute top-40 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-primary-500/10 via-transparent to-transparent blur-[120px] pointer-events-none z-0"></div>

      <div className="relative z-20">
        <TenantHeader tenantName={tenant.name} />
      </div>

      <div className="w-full max-w-5xl mx-auto px-6 pt-12 pb-16 space-y-10 relative z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        
        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 text-xs text-muted font-bold glass-panel px-5 py-2 rounded-full shadow-sm w-fit">
          <Link href="/" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">الرئيسية</Link>
          <span className="opacity-50">/</span>
          <span>المحاضرات</span>
          <span className="opacity-50">/</span>
          <span className="text-foreground truncate max-w-[200px] md:max-w-xs">{course.title}</span>
        </div>

        {/* Hero Course Info */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-black shadow-sm">
            <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse"></span>
            <span>محاضرة متكاملة ({totalModules} وحدات • {totalLessons} دروس)</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-black text-foreground tracking-tight leading-[1.2] text-balance">
            {course.title}
          </h1>

          <p className="text-lg md:text-xl text-muted font-medium leading-relaxed max-w-3xl">
            {course.description || "تصفح المحتوى والدروس المتاحة في هذه المحاضرة لتطوير مهاراتك بشكل متكامل."}
          </p>
        </div>

        <div className="pt-2">
          <EnrollmentCheckout
            courseId={course.id}
            coursePrice={Number(course.price)}
            tenantSubdomain={subdomain}
            tenantName={tenant.name}
            firstLessonId={firstLessonId}
          />
        </div>

        <div className="pt-8">
          <div className="flex items-center gap-4 mb-6">
            <h2 className="text-2xl font-black text-foreground">محتوى المحاضرة المتاح</h2>
            <div className="h-px flex-1 bg-gradient-to-l from-border-ui to-transparent"></div>
          </div>
          <CourseCurriculum courseId={course.id} modules={course.modules} coursePrice={Number(course.price)} />
        </div>

        <div className="pt-8">
          <CourseReviews subdomain={subdomain} courseId={course.id} />
        </div>
      </div>
    </main>
  );
}
