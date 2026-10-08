import { BookOpen, Star, Users } from "lucide-react";
import { getTenantUrl } from "@/lib/tenantUrl";
import { resolveStorageUrl } from "@/lib/storage";

export interface TopTeacherItem {
  tenantId: string;
  academyName: string;
  subdomain: string;
  teacher: {
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  teacherName: string;
  totalCourses: number;
  totalStudents: number;
  avgRating: number | null;
  totalReviews: number;
  featuredCourses: string[];
}

export interface TeacherProofProps {
  teachers: TopTeacherItem[];
  loading?: boolean;
}

export function TeacherProof({ teachers, loading }: TeacherProofProps) {
  if (loading) {
    return (
      <section id="top-teachers" className="py-20 border-b border-border-ui bg-surface">
        <div className="max-w-7xl mx-auto px-5 text-center">
          <div className="animate-pulse space-y-4 max-w-sm mx-auto">
            <div className="h-4 bg-surface-hover rounded-md w-1/3 mx-auto"></div>
            <div className="h-8 bg-surface-hover rounded-md w-2/3 mx-auto"></div>
          </div>
        </div>
      </section>
    );
  }

  if (!teachers || teachers.length === 0) {
    return null;
  }

  return (
    <section id="top-teachers" className="py-20 border-b border-border-ui bg-surface scroll-mt-20">
      <div className="max-w-7xl mx-auto px-5">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
            أكاديميات على رِواق
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
            أكاديميات ومعلمون يثقون برِواق
          </h2>
          <p className="text-base text-muted font-medium leading-relaxed text-pretty">
            تصفح الأكاديميات والدورات المنشورة، واطلع على أعداد الطلاب والتقييمات المتاحة لكل أكاديمية.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teachers.map((t) => {
            const avatarSrc = resolveStorageUrl(t.teacher.avatarUrl);
            const tenantHref = getTenantUrl(t.subdomain);

            return (
              <a
                key={t.tenantId}
                href={tenantHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-border-ui bg-surface p-6 shadow-xs hover:border-primary-500/50 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="relative w-14 h-14 rounded-full overflow-hidden shrink-0 border border-primary-500/20 bg-surface-hover">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={t.teacherName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-primary-600 text-white font-black text-lg flex items-center justify-center">
                          {t.teacher.firstName ? t.teacher.firstName.charAt(0) : "م"}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-black text-foreground truncate group-hover:text-primary-600 transition-colors">
                        {t.teacherName}
                      </h3>
                      <p className="text-xs text-muted font-bold truncate mt-0.5">
                        {t.academyName}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1.5 text-xs text-amber-500 font-black">
                        {t.totalReviews > 0 && t.avgRating != null && <Star className="w-3.5 h-3.5 fill-current text-amber-500" />}
                        <span>{t.totalReviews > 0 && t.avgRating != null ? t.avgRating.toFixed(1) : "لا توجد تقييمات بعد"}</span>
                        <span className="text-[11px] font-medium text-muted">
                          ({t.totalReviews || 0} تقييم)
                        </span>
                      </div>
                    </div>
                  </div>

                  {t.featuredCourses && t.featuredCourses.length > 0 && (
                    <div className="pt-2 border-t border-border-ui/60">
                      <p className="text-[11px] font-bold text-muted mb-2">أبرز الدورات:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {t.featuredCourses.map((c, i) => (
                          <span
                            key={i}
                            className="px-2 py-1 rounded-md text-[11px] font-bold bg-surface-hover text-foreground truncate max-w-full"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-border-ui flex items-center justify-between text-xs font-bold text-muted">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-primary-600" />
                    <span>{t.totalStudents} طالب مسجل</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-primary-600" />
                    <span>{t.totalCourses} دورات</span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
