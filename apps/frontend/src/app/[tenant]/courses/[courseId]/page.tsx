import PublicUnavailable from "@/components/PublicUnavailable";
import { ServerApiTemporaryError } from "@/lib/serverApi";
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
import { academyIcons, plainDescription } from "@/lib/platformMetadata";

type PublicCourseResponse = {
  tenant: {
    name: string;
    subdomain: string;
    teacher?: { firstName: string; lastName: string; avatarUrl: string | null } | null;
    metaTitle?: string | null;
    metaDescription?: string | null;
  };
  course: {
    id: string;
    title: string;
    description: string | null;
    metaTitle?: string | null;
    metaDescription?: string | null;
    thumbnailUrl: string | null;
    price: number | string;
    isPublished?: boolean;
    isArchived?: boolean;
    avgRating?: number | null;
    ratingCount?: number;
    modules: CourseModule[];
  };
};

type CourseModule = {
  id: string;
  title: string;
  order: number;
  isIndependentlyPurchasable?: boolean;
  price?: number | string | null;
  lessons: Lesson[];
};

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  isFreePreview: boolean;
  order: number;
  price?: number | string | null;
  isAvailableIndividually?: boolean;
  quiz?: {
    id: string;
    title: string;
  } | null;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; courseId: string }>;
}): Promise<Metadata> {
  const { tenant: subdomain, courseId } = await params;
  let data: PublicCourseResponse | null;
  try {
    data = await serverApiGet<PublicCourseResponse>(`/public/tenants/${subdomain}/courses/${courseId}`);
  } catch (error) {
    if (!(error instanceof ServerApiTemporaryError)) throw error;
    return { title: "الخدمة غير متاحة مؤقتًا", robots: {index:false,follow:true} };
  }

  if (!data) {
    return { title: "الدورة غير موجودة", robots: {index:false,follow:true} };
  }

  const { course, tenant } = data;
  const defaultTitle = `${course.title} | ${tenant.name}`;
  const defaultDescription = (course.description ? plainDescription(course.description).slice(0,180) : "") || `سجل الآن في كورس ${course.title} في ${tenant.name} على منصة رِواق التعليمية. شروحات عالية الجودة واختبارات تفاعلية.`;
  const title = course.metaTitle?.trim() || defaultTitle;
  const description = course.metaDescription?.trim() || defaultDescription;
  const thumbnail = resolveStorageUrl(course.thumbnailUrl);
  const avatar = resolveStorageUrl(tenant.teacher?.avatarUrl);
  const canonicalUrl = `https://${getTenantHost(subdomain)}/courses/${courseId}`;
  const isDraft = course.isPublished === false;

  return {
    title: { absolute: title },
    description,
    robots: isDraft
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    alternates: {
      canonical: canonicalUrl,
    },
    icons: academyIcons(avatar),
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: tenant.name,
      locale: "ar_EG",
      type: "website",
      images: thumbnail
        ? [{ url: thumbnail, alt: course.title }]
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
  let data: PublicCourseResponse | null;
  try {
    data = await serverApiGet<PublicCourseResponse>(`/public/tenants/${subdomain}/courses/${courseId}`);
  } catch (error) {
    if (!(error instanceof ServerApiTemporaryError)) throw error;
    return <PublicUnavailable />;
  }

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
        ...(tenant.teacher ? { instructor: {
          "@type": "Person",
          name: `${tenant.teacher.firstName} ${tenant.teacher.lastName}`.trim(),
          image: resolveStorageUrl(tenant.teacher.avatarUrl) || undefined,
        }} : {}),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: tenant.name,
          item: tenantUrl,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: course.title,
          item: courseUrl,
        },
      ],
    },
  ];

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden selection:bg-primary-500/30">
      {/* Schema.org Course & Breadcrumb Structured Data (Published courses only) */}
      {course.isPublished && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }}
        />
      )}

      <div className="relative z-20">
        <TenantHeader tenantName={tenant.name} />
      </div>

      {course.isPublished === false && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-800 dark:text-amber-300 py-2.5 px-4 text-center text-xs font-bold flex items-center justify-center gap-2 relative z-20">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
          <span>{course.isArchived ? "الكورس مؤرشف والمحتوى المشترى متاح في قائمة الدروس." : "معاينة خاصة لطاقم التدريس. الكورس مسودة قيد الإعداد."}</span>
        </div>
      )}

      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-16 space-y-8 relative z-10">
        
        {/* Breadcrumbs */}
        <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-muted font-medium">
          <Link href="/" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">الرئيسية</Link>
          <span>/</span>
          <Link href="/#courses" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">المحاضرات</Link>
          <span>/</span>
          <span className="text-foreground truncate max-w-[200px] md:max-w-xs">{course.title}</span>
        </nav>

        {/* Hero Course Info */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-600 dark:bg-primary-400"></span>
            <span>محاضرة متكاملة ({totalModules} وحدات • {totalLessons} دروس)</span>
          </div>

          <h1 className="text-3xl md:text-5xl font-bold text-foreground tracking-tight leading-tight text-balance">
            {course.title}
          </h1>

          <p className="text-base md:text-lg text-muted font-normal leading-relaxed max-w-3xl">
            {course.description || "تصفح المحتوى والدروس المتاحة في هذه المحاضرة لتطوير مهاراتك بشكل متكامل."}
          </p>
        </div>

        {course.isPublished && !course.isArchived && (
          <EnrollmentCheckout
            courseId={course.id}
            coursePrice={Number(course.price)}
            tenantSubdomain={subdomain}
            tenantName={tenant.name}
            firstLessonId={firstLessonId}
          />
        )}

        <div className="pt-8 border-t border-border-ui">
          <div className="mb-6">
            <h2 className="text-xl md:text-2xl font-bold text-foreground">محتوى المحاضرة والدروس</h2>
            <p className="text-sm text-muted mt-1 font-normal">تصفح الوحدات والدروس المتضمنة في هذا الكورس</p>
          </div>
          <CourseCurriculum
            courseId={course.id}
            courseTitle={course.title}
            tenantSubdomain={subdomain}
            unitSalesVisible={course.isPublished === true && !course.isArchived}
            modules={course.modules}
            coursePrice={Number(course.price)}
          />
        </div>

        <div className="pt-8 border-t border-border-ui">
          <CourseReviews subdomain={subdomain} courseId={course.id} />
        </div>
      </div>
    </main>
  );
}
