import { notFound } from "next/navigation";
import EnrollmentCheckout from "../../../../components/EnrollmentCheckout";
import CourseCurriculum from "../../../../components/CourseCurriculum";
import TenantHeader from "../../../../components/TenantHeader";
import Link from "next/link";
import { serverApiGet } from "../../../../lib/serverApi";

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  isFreePreview: boolean;
  order: number;
};

type CourseModule = {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
};

type PublicCourseResponse = {
  tenant: {
    id: string;
    name: string;
    subdomain: string;
  };
  course: {
    id: string;
    title: string;
    description: string | null;
    thumbnailUrl: string | null;
    price: number | string;
    modules: CourseModule[];
  };
};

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

  return (
    <main className="relative flex flex-col min-h-screen bg-slate-50 text-slate-900 pb-24">
      <TenantHeader tenantName={tenant.name} tenantSubdomain={tenant.subdomain} darkMode={false} />

      <div className="w-full max-w-4xl mx-auto px-6 pt-8 pb-12 space-y-8">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <Link href="/" className="hover:text-indigo-600 transition-colors">الرئيسية</Link>
          <span>/</span>
          <span>المحاضرات</span>
          <span>/</span>
          <span className="text-slate-800 font-bold truncate max-w-xs">{course.title}</span>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold">
            <span>✨ محاضرة شاملة ({totalModules} وحدات • {totalLessons} دروس)</span>
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight leading-snug">
            {course.title}
          </h1>

          <p className="text-base text-slate-600 font-normal leading-relaxed">
            {course.description || "تصفح المحتوى والدروس المتاحة في هذه المحاضرة لتطوير مهاراتك بشكل متكامل."}
          </p>
        </div>

        <EnrollmentCheckout
          courseId={course.id}
          coursePrice={Number(course.price)}
          tenantSubdomain={subdomain}
          firstLessonId={firstLessonId}
        />

        <div className="pt-4">
          <CourseCurriculum courseId={course.id} modules={course.modules} />
        </div>
      </div>
    </main>
  );
}
