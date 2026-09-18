"use client";

import Link from "next/link";
import Image from "next/image";
import { BookOpen, Star, Play, ShieldCheck, ArrowLeft } from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";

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
      className={`group flex flex-col rounded-xl border bg-surface transition-colors overflow-hidden ${
        isSuspended ? "border-danger-300/60 bg-danger-50/10" : "border-border-ui hover:border-primary-400"
      }`}
    >
      {/* Thumbnail Container */}
      <div className="relative aspect-video w-full bg-surface-hover overflow-hidden border-b border-border-ui">
        {course.thumbnailUrl && resolveStorageUrl(course.thumbnailUrl) ? (
          <Image
            src={resolveStorageUrl(course.thumbnailUrl)!}
            alt={course.title}
            fill
            className={`object-cover ${isSuspended ? "grayscale" : ""}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-primary-50 dark:bg-primary-500/10">
            <div className="w-14 h-14 rounded-xl bg-primary-600 text-white flex items-center justify-center">
              <BookOpen className="w-7 h-7 text-white" />
            </div>
          </div>
        )}

        {/* Play Icon overlay on hover */}
        <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center shadow-md">
            <Play className="w-4 h-4 fill-white text-white translate-x-[-1px]" />
          </div>
        </div>

        {/* Top Badges */}
        <div className="absolute top-3 start-3 flex items-center gap-2 z-10">
          {isSuspended ? (
            <span className="bg-danger-600 text-white px-2.5 py-0.5 rounded-md text-[11px] font-bold">
              الحساب موقوف
            </span>
          ) : (
            <span className="bg-surface/90 border border-border-ui px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-foreground">
              محاضرة مسجلة
            </span>
          )}
        </div>

        {/* Free Badge */}
        {isFree && !isSuspended && (
          <div className="absolute bottom-3 end-3 bg-primary-600 text-white px-2.5 py-0.5 rounded-md text-xs font-bold z-10">
            مجانية
          </div>
        )}
      </div>

      {/* Content Body */}
      <div className="p-5 flex flex-col flex-1 gap-3">
        <h3 className="text-base font-black text-foreground line-clamp-1 leading-snug group-hover:text-primary-600 transition-colors">
          {course.title}
        </h3>

        <p className="text-muted text-xs line-clamp-2 flex-1 leading-relaxed font-medium">
          {course.description || "تصفح المحتوى والدروس المتاحة في هذه المحاضرة لتطوير مهاراتك بشكل متكامل."}
        </p>

        {/* Rating Stars */}
        {hasRating ? (
          <div className="flex items-center gap-2 pt-0.5">
            <span className="inline-flex items-center gap-0.5" dir="ltr">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-3.5 h-3.5 ${
                    star <= Math.round(course.avgRating!)
                      ? "fill-amber-400 text-amber-400"
                      : "fill-secondary-200 dark:fill-secondary-800 text-secondary-300 dark:text-secondary-700"
                  }`}
                />
              ))}
            </span>
            <span className="text-xs font-bold text-foreground">
              {course.avgRating} <span className="text-muted font-normal">({course.ratingCount})</span>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs font-bold text-muted pt-0.5">
            <ShieldCheck className="w-3.5 h-3.5 text-primary-600" />
            <span>مشاهدة آمنة ومحمية</span>
          </div>
        )}

        {/* Price & Action Footer */}
        <div className="flex items-center justify-between pt-3.5 mt-auto border-t border-border-ui">
          <div className="flex items-baseline gap-1">
            {!isFree ? (
              <>
                <span className="text-xl font-black text-foreground">{Number(course.price)}</span>
                <span className="text-xs font-bold text-muted">ج.م</span>
              </>
            ) : (
              <span className="text-success-600 dark:text-success-400 font-black text-base">مجاناً</span>
            )}
          </div>

          {isSuspended ? (
            <span className="text-[11px] font-bold text-danger-600 bg-danger-50 dark:bg-danger-500/10 px-2.5 py-1 rounded-lg border border-danger-200">
              موقوف
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 group-hover:text-primary-700 transition-colors">
              <span>عرض المحاضرة</span>
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}