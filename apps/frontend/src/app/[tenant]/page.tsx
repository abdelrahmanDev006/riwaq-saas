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
    id: string;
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
    <main className="relative flex flex-col min-h-screen bg-slate-50 text-slate-900 pb-24">
      {/* Clean Navbar */}
      <TenantHeader tenantName={tenant.name} tenantSubdomain={tenant.subdomain} darkMode={false} />

      {/* Hero Section */}
      <section className="w-full bg-white border-b border-slate-200/80 py-16 text-center">
        <div className="max-w-4xl mx-auto px-6 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 shadow-sm">
            <span className="text-xs font-bold text-emerald-700">أهلاً بك في أكاديميتنا 🚀</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-black text-slate-900 leading-snug tracking-tight">
            اكتشف أحدث المحاضرات <br/>
            <span className="bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">وطوّر مهاراتك اليوم</span>
          </h1>

          <p className="text-base text-slate-600 max-w-xl mx-auto font-medium leading-relaxed">
            تصفح قائمة المحاضرات التعليمية المتاحة بالأكاديمية وانضم إلى رحلة التعلم والتطوير.
          </p>

          <div className="pt-2 flex items-center justify-center gap-6 text-xs text-slate-500 font-bold">
            <span>📚 {tenant.courses.length} محاضرات متخصصة</span>
            <span>•</span>
            <span>⚡ وصول مباشر ومستمر</span>
            <span>•</span>
            <span>📱 تعلم من أي جهاز</span>
          </div>
        </div>
      </section>

      {/* Courses Section */}
      <section className="w-full max-w-5xl mx-auto px-6 pt-12 pb-16">
        <div className="flex items-center justify-between pb-6 mb-6 border-b border-slate-200">
          <div>
            <h2 className="text-2xl font-black text-slate-900">المحاضرات المتاحة</h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">اختر المحاضرة المناسبة وابدأ في التعلم</p>
          </div>
          <span className="px-3.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-full">
            {tenant.courses.length} محاضرة
          </span>
        </div>

        {tenant.courses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 justify-center">
            {tenant.courses.map((course) => (
              <CourseCard key={course.id} course={course} tenantSubdomain={subdomain} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-[2.5rem] p-12 text-center border border-slate-200/80 shadow-sm flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mb-4 border border-emerald-200">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-1">لا توجد محاضرات متاحة حالياً</h3>
            <p className="text-slate-500 font-medium text-xs">يقوم المعلم بإضافة وتحديث المحاضرات حالياً، يرجى العودة لاحقاً.</p>
          </div>
        )}
      </section>
    </main>
  );
}
