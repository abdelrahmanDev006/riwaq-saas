"use client";

import Link from "next/link";
import Image from "next/image";
import { BookOpen, Star, Play, Sparkles, ShieldCheck, ArrowLeft } from "lucide-react";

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
      alert("حسابك موقوف مؤقتاً في هذه الأكاديمية. لا يمكنك الدخول لمحتوى الدورة أو الشراء. يرجى التواصل مع الإدارة.");
    }
  };

  const isFree = Number(course.price) === 0;
  const hasRating = !!course.avgRating && course.ratingCount && course.ratingCount > 0;

  return (
    <Link
      href={`/courses/${course.id}`}
      onClick={handleClick}
      className={`group flex flex-col glass-card rounded-3xl overflow-hidden hover:shadow-2xl hover:shadow-primary-800/15 hover:-translate-y-1.5 transition-all duration-300 ${
        isSuspended ? "border-danger-300/60 bg-danger-50/10" : "border-border-ui"
      }`}
    >
      {/* Thumbnail Container */}
      <div className="relative h-56 w-full bg-surface-hover overflow-hidden border-b border-border-ui/60">
        <div className="absolute inset-0 bg-mesh opacity-15 mix-blend-overlay"></div>
        {course.thumbnailUrl ? (
          <Image
            src={course.thumbnailUrl}
            alt={course.title}
            fill
            className={`object-cover transition-transform duration-700 ${isSuspended ? "grayscale" : "group-hover:scale-108"}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-900/10 via-surface to-accent-500/10">
            <div className="w-20 h-20 rounded-2xl gradient-primary text-white flex items-center justify-center shadow-xl shadow-primary-700/25 group-hover:scale-110 transition-transform duration-500">
              <BookOpen className="w-9 h-9 text-white" />
            </div>
          </div>
        )}

        {/* Play Icon overlay on hover */}
        <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full gradient-gold text-white flex items-center justify-center shadow-xl shadow-accent-600/40 scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="w-6 h-6 fill-white text-white translate-x-[-1px]" />
          </div>
        </div>

        {/* Top Badges */}
        <div className="absolute top-4 start-4 flex items-center gap-2 z-10">
          {isSuspended ? (
            <span className="bg-danger-600 text-white px-3.5 py-1 rounded-full text-[11px] font-black shadow-md">
              الحساب موقوف
            </span>
          ) : (
            <span className="bg-background/90 backdrop-blur-md border border-border-ui px-3.5 py-1 rounded-full text-[11px] font-black text-foreground shadow-sm flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-accent-500" />
              محاضرة معتمدة
            </span>
          )}
        </div>

        {/* Free Badge */}
        {isFree && !isSuspended && (
          <div className="absolute bottom-4 end-4 gradient-gold text-white px-3.5 py-1 rounded-xl text-xs font-black shadow-lg shadow-accent-600/30 z-10">
            مجانية بالكامل
          </div>
        )}
      </div>

      {/* Content Body */}
      <div className="p-6 flex flex-col flex-1 gap-3.5">
        <h3 className="text-lg font-black text-foreground line-clamp-1 leading-snug group-hover:text-primary-600 transition-colors">
          {course.title}
        </h3>

        <p className="text-muted text-xs line-clamp-2 flex-1 leading-relaxed font-medium">
          {course.description || "تصفح المحتوى والدروس المتاحة في هذه المحاضرة لتطوير مهاراتك بشكل متكامل."}
        </p>

        {/* Rating Stars */}
        {hasRating ? (
          <div className="flex items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-0.5" dir="ltr">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-3.5 h-3.5 ${
                    star <= Math.round(course.avgRating!)
                      ? "fill-amber-400 text-amber-400"
                      : "fill-border-ui text-border-ui"
                  }`}
                />
              ))}
            </span>
            <span className="text-xs font-black text-foreground">
              {course.avgRating} <span className="text-muted font-normal">({course.ratingCount} تقييم)</span>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs font-bold text-muted pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-primary-500" />
            <span>مشاهدة آمنة ومحمية</span>
          </div>
        )}

        {/* Price & Action Footer */}
        <div className="flex items-center justify-between pt-4 mt-auto border-t border-border-ui/60">
          <div className="flex items-baseline gap-1">
            {!isFree ? (
              <>
                <span className="text-2xl font-black text-foreground">{Number(course.price)}</span>
                <span className="text-xs font-bold text-muted">ج.م</span>
              </>
            ) : (
              <span className="text-success-600 dark:text-success-400 font-black text-lg">مجاناً</span>
            )}
          </div>

          {isSuspended ? (
            <span className="text-[11px] font-bold text-danger-600 bg-danger-50 dark:bg-danger-500/10 px-3 py-1.5 rounded-xl border border-danger-200 dark:border-danger-500/20">
              موقوف
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-primary-700 dark:text-primary-300 group-hover:text-accent-600 transition-colors">
              <span>عرض المحاضرة</span>
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}