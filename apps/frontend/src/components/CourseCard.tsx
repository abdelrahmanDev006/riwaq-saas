"use client";

import Link from "next/link";
import Image from "next/image";
import { BookOpen, Star } from "lucide-react";

interface Course {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  price: any;
  avgRating?: number | null;
  ratingCount?: number;
}

interface CourseCardProps {
  course: Course;
  tenantSubdomain: string;
  /** Resolved once per page by the parent — never fetch /auth/me per card. */
  isSuspended?: boolean;
}

export default function CourseCard({ course, isSuspended = false }: CourseCardProps) {
  const handleClick = (e: React.MouseEvent) => {
    if (isSuspended) {
      e.preventDefault();
      alert("حسابك موقوف مؤقتاً في هذه الأكاديمية. لا يمكنك الدخول لمحتوى الدورة أو الشراء. يرجى التواصل مع الدعم الفني لإعادة تفعيل الحساب.");
    }
  };

  const isFree = Number(course.price) === 0;
  const hasRating = !!course.avgRating && course.ratingCount && course.ratingCount > 0;

  return (
    <Link
      href={`/courses/${course.id}`}
      onClick={handleClick}
      className={`group flex flex-col glass-card rounded-2xl overflow-hidden hover:shadow-xl hover:shadow-primary-500/10 hover:-translate-y-1 transition-all duration-300 ${isSuspended ? "border-danger-200/50 bg-danger-50/10" : "border-border-ui"}`}
    >
      {/* Thumbnail */}
      <div className="relative h-52 w-full bg-surface-hover/50 overflow-hidden border-b border-border-ui/50">
        <div className="absolute inset-0 bg-mesh opacity-10 mix-blend-overlay"></div>
        {course.thumbnailUrl ? (
          <Image src={course.thumbnailUrl} alt={course.title} fill className={`object-cover transition-transform duration-700 ${isSuspended ? "grayscale" : "group-hover:scale-110"}`} />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-20 h-20 rounded-2xl gradient-primary text-white flex items-center justify-center shadow-xl shadow-primary-500/30 group-hover:scale-110 transition-transform duration-500">
              <BookOpen className="w-9 h-9" />
            </div>
          </div>
        )}

        <div className="absolute top-4 start-4 flex items-center gap-2">
          {isSuspended ? (
            <span className="bg-danger-600/90 backdrop-blur text-white px-3 py-1.5 rounded-full text-[11px] font-bold shadow-sm">موقوف</span>
          ) : (
            <span className="bg-background/85 backdrop-blur border border-border-ui px-3 py-1.5 rounded-full text-[11px] font-bold text-foreground shadow-sm">
              محاضرة مسجلة
            </span>
          )}
        </div>

        {isFree && !isSuspended && (
          <div className="absolute bottom-4 end-4 gradient-primary text-white px-3 py-1.5 rounded-lg text-[11px] font-black shadow-lg shadow-primary-500/30">
            مجانية
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-5 md:p-6 flex flex-col flex-1 gap-3">
        <h3 className="text-lg font-black text-foreground line-clamp-1 leading-snug group-hover:text-primary-500 transition-colors">
          {course.title}
        </h3>

        <p className="text-muted text-sm line-clamp-2 flex-1 leading-relaxed font-medium">
          {course.description || "لا يوجد وصف متاح لهذه المحاضرة حالياً."}
        </p>

        {hasRating && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1" dir="ltr">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-3.5 h-3.5 ${
                    star <= Math.round(course.avgRating!) ? "fill-amber-400 text-amber-400" : "fill-border-ui text-border-ui"
                  }`}
                />
              ))}
            </span>
            <span className="text-xs font-bold text-muted">
              {course.avgRating} ({course.ratingCount})
            </span>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 mt-auto border-t border-border-ui/60">
          <span className="text-xl font-black text-foreground flex items-baseline gap-1">
            {!isFree ? (
              <>
                {Number(course.price)}
                <span className="text-xs font-bold text-muted">ج.م</span>
              </>
            ) : (
              <span className="text-success-600 dark:text-success-400 font-bold text-base">مجانًا</span>
            )}
          </span>

          {isSuspended ? (
            <span className="text-[11px] font-bold text-danger-600 bg-danger-50 dark:bg-danger-500/10 px-3 py-1.5 rounded-xl border border-danger-200 dark:border-danger-500/20">
              الحساب موقوف
            </span>
          ) : (
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-surface-hover group-hover:gradient-primary group-hover:text-white text-foreground transition-all shadow-sm group-hover:scale-110">
              <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}