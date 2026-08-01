import { notFound } from "next/navigation";
import CourseCard from "../../components/CourseCard";
import TenantHeader from "../../components/TenantHeader";
import { serverApiGet } from "../../lib/serverApi";

type PublicCourse = {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  price: number | string;
};

type PublicTenantResponse = {
  tenant: {
    name: string;
    subdomain: string;
    courses: PublicCourse[];
  };
};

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
      {/* Mesh Gradients Background */}
      <div className="absolute inset-0 z-0 bg-mesh opacity-30 dark:opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(at 100% 0%, rgba(var(--color-primary-500-rgb), 0.1) 0px, transparent 50%), radial-gradient(at 0% 100%, rgba(var(--color-secondary-500-rgb), 0.1) 0px, transparent 50%)' }}></div>
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-primary-500/10 via-transparent to-transparent blur-[120px] pointer-events-none z-0"></div>

      <div className="relative z-20">
        <TenantHeader tenantName={tenant.name} />
      </div>

      {/* Hero Section */}
      <section className="w-full pt-28 pb-20 text-center relative z-10 px-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full glass-card border border-primary-500/20 shadow-lg shadow-primary-500/5 animate-in fade-in slide-in-from-top-4 duration-700">
            <span className="w-2 h-2 rounded-full bg-primary-500 animate-ping"></span>
            <span className="text-xs font-bold text-primary-700 dark:text-primary-300">أهلاً بك في أكاديميتنا 🚀</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-black text-foreground leading-[1.2] tracking-tight text-balance animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100 fill-mode-both">
            اكتشف أحدث المحاضرات <br/>
            <span className="bg-gradient-to-r from-primary-600 to-secondary-500 bg-clip-text text-transparent drop-shadow-sm">وطوّر مهاراتك اليوم</span>
          </h1>

          <p className="text-lg md:text-xl text-muted max-w-2xl mx-auto font-medium leading-relaxed animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200 fill-mode-both">
            تصفح قائمة المحاضرات التعليمية المتاحة بالأكاديمية وانضم إلى رحلة التعلم والتطوير بكل سهولة ومرونة.
          </p>

          <div className="pt-6 flex flex-wrap items-center justify-center gap-4 md:gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300 fill-mode-both">
            <div className="glass-panel px-6 py-3 rounded-2xl flex items-center gap-3">
              <span className="text-2xl">📚</span>
              <div className="text-start">
                <p className="text-[10px] text-muted font-bold">إجمالي المحاضرات</p>
                <p className="text-lg font-black text-foreground leading-tight">{tenant.courses.length} محاضرة</p>
              </div>
            </div>
            <div className="glass-panel px-6 py-3 rounded-2xl flex items-center gap-3">
              <span className="text-2xl">⚡</span>
              <div className="text-start">
                <p className="text-[10px] text-muted font-bold">وصول مستمر</p>
                <p className="text-lg font-black text-foreground leading-tight">تعلم في أي وقت</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Courses Bento Grid Section */}
      <section id="courses" className="w-full max-w-6xl mx-auto px-6 pt-12 pb-16 scroll-mt-32 relative z-10 animate-in fade-in duration-1000 delay-500 fill-mode-both">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 mb-8 border-b border-border-ui/50">
          <div>
            <h2 className="text-3xl font-black text-foreground">المحاضرات المتاحة</h2>
            <p className="text-sm text-muted font-medium mt-1">اختر المحاضرة المناسبة وابدأ في التعلم فوراً</p>
          </div>
          <span className="px-4 py-2 glass-panel text-foreground text-sm font-bold rounded-full shadow-sm">
            {tenant.courses.length} محاضرة متاحة
          </span>
        </div>

        {tenant.courses.length > 0 ? (
          <div className="bento-grid">
            {tenant.courses.map((course) => (
              <CourseCard key={course.id} course={course} tenantSubdomain={subdomain} />
            ))}
          </div>
        ) : (
          <div className="glass-card rounded-[3rem] p-16 text-center shadow-lg shadow-primary-500/5 flex flex-col items-center justify-center relative overflow-hidden">
             <div className="absolute inset-0 bg-mesh opacity-5 mix-blend-overlay"></div>
            <div className="w-24 h-24 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 rounded-[2rem] flex items-center justify-center mb-6 border border-primary-200 dark:border-primary-500/20 shadow-inner relative z-10">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
            </div>
            <h3 className="text-2xl font-black text-foreground mb-2 relative z-10">لا توجد محاضرات متاحة حالياً</h3>
            <p className="text-muted font-medium text-sm max-w-md relative z-10">يقوم المعلم بإضافة وتحديث المحاضرات حالياً. يرجى العودة لاحقاً لاستكشاف المحتوى الجديد.</p>
          </div>
        )}
      </section>
    </main>
  );
}
