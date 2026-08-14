import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BookOpen, Zap } from "lucide-react";
import CourseCatalogue from "../../components/CourseCatalogue";
import TenantHeader from "../../components/TenantHeader";
import Reveal from "../../components/Reveal";
import { serverApiGet } from "../../lib/serverApi";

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
  const title = `${tenant.name} | أكاديمية رِواق`;
  const description = `اكتشف محاضرات ${tenant.name} على منصة رِواق. ${tenant.courses.length} محاضرة متاحة. انضم الآن وابدأ التعلم!`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: "منصة رِواق التعليمية",
      locale: "ar_EG",
      type: "website",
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

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden selection:bg-primary-500/30">
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_70%)] pointer-events-none z-0"></div>

      <div className="relative z-20">
        <TenantHeader tenantName={tenant.name} />
      </div>

      {/* Hero Section */}
      <section className="w-full pt-20 pb-16 text-center relative z-10 px-6">
        <div className="max-w-4xl mx-auto space-y-7">
          <Reveal>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary-200 dark:border-primary-500/30 bg-primary-50/60 dark:bg-primary-500/10">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-gradient-to-br from-primary-500 to-secondary-500"></span>
              </span>
              <span className="text-xs font-bold text-primary-700 dark:text-primary-300">أهلاً بك في {tenant.name}</span>
            </div>
          </Reveal>

          <Reveal delay={130}>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-foreground leading-[1.18] tracking-tight text-balance">
              اكتشف أحدث المحاضرات
              <span className="block text-gradient-vibrant">وطوّر مهاراتك اليوم</span>
            </h1>
          </Reveal>

          <Reveal delay={260}>
            <p className="text-lg md:text-xl text-muted max-w-2xl mx-auto font-medium leading-relaxed">
              تصفح قائمة المحاضرات التعليمية المتاحة بالأكاديمية وانضم إلى رحلة التعلم والتطوير بكل سهولة ومرونة.
            </p>
          </Reveal>

          <Reveal delay={390}>
            <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
              <div className="glass-panel rounded-2xl flex items-center gap-4 px-6 py-4">
                <div className="w-11 h-11 rounded-xl gradient-primary text-white flex items-center justify-center shadow-lg shadow-primary-500/30 icon-bounce">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="text-start">
                  <p className="text-[10px] text-muted font-bold">إجمالي المحاضرات</p>
                  <p className="text-xl font-black text-foreground leading-tight">{tenant.courses.length} محاضرة</p>
                </div>
              </div>
              <div className="glass-panel rounded-2xl flex items-center gap-4 px-6 py-4">
                <div className="w-11 h-11 rounded-xl bg-secondary-500 text-white flex items-center justify-center shadow-lg shadow-secondary-500/30 icon-bounce">
                  <Zap className="w-5 h-5" />
                </div>
                <div className="text-start">
                  <p className="text-[10px] text-muted font-bold">وصول مستمر</p>
                  <p className="text-xl font-black text-foreground leading-tight">تعلم في أي وقت</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Courses Grid Section */}
      <section id="courses" className="w-full max-w-6xl mx-auto px-6 pt-8 pb-16 scroll-mt-32 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-border-ui/60">
          <Reveal>
            <div>
              <p className="text-xs font-black tracking-widest text-primary-500 mb-2">المكتبة التعليمية</p>
              <h2 className="text-3xl font-black text-foreground">المحاضرات المتاحة</h2>
              <p className="text-sm text-muted font-medium mt-1.5">اختر المحاضرة المناسبة وابدأ في التعلم فوراً</p>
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
          <div className="bg-surface border border-border-ui rounded-2xl p-16 text-center flex flex-col items-center justify-center relative overflow-hidden mt-8">
            <div className="w-24 h-24 gradient-primary text-white rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-primary-500/30 relative z-10">
              <BookOpen className="w-12 h-12" />
            </div>
            <h3 className="text-2xl font-black text-foreground mb-2 relative z-10">لا توجد محاضرات متاحة حالياً</h3>
            <p className="text-muted font-medium text-sm max-w-md relative z-10">يقوم المعلم بإضافة وتحديث المحاضرات حالياً. يرجى العودة لاحقاً لاستكشاف المحتوى الجديد.</p>
          </div>
        )}
      </section>
    </main>
  );
}
