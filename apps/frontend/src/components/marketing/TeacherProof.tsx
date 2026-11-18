"use client";

import { useMemo } from "react";
import { BookOpen, Star, Users, ExternalLink, Sparkles, CheckCircle2 } from "lucide-react";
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
  // Ensure we have at least 8 items in the base array so the track is richly populated
  const baseList = useMemo(() => {
    if (!teachers || teachers.length === 0) return [];
    let list = [...teachers];
    while (list.length < 8) {
      list = [...list, ...teachers];
    }
    return list;
  }, [teachers]);

  // Duplicate baseList exactly twice (Half 1 + Half 2) for a seamless 100% gapless infinite loop
  const marqueeItems = useMemo(() => {
    if (baseList.length === 0) return [];
    return [...baseList, ...baseList];
  }, [baseList]);

  // Dynamic animation duration: ~4.2 seconds per card so movement is calm, slow, and readable
  const durationSec = useMemo(() => {
    return Math.max(35, Math.round(baseList.length * 4.2));
  }, [baseList]);

  if (loading) {
    return (
      <section id="top-teachers" className="py-12 border-b border-border-ui bg-surface">
        <div className="max-w-7xl mx-auto px-5 text-center">
          <div className="animate-pulse space-y-3 max-w-sm mx-auto">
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
    <section id="top-teachers" className="py-12 sm:py-14 border-b border-border-ui bg-surface scroll-mt-20 overflow-hidden">
      {/* Section Header */}
      <div className="max-w-7xl mx-auto px-5 mb-6 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 border border-primary-200/60 dark:border-primary-800/60 mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>أكاديميات على رِواق</span>
          <span className="w-1 h-1 rounded-full bg-primary-400 dark:bg-primary-500"></span>
          <span>{teachers.length} أكاديميات نشطة</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          أكاديميات ومعلمون يثقون برِواق
        </h2>
      </div>

      {/* Infinite Horizontal Marquee moving from Left to Right */}
      <div 
        className="relative w-full overflow-hidden py-2 group select-none"
        dir="ltr"
      >
        {/* Left Edge Gradient Fade */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 bg-gradient-to-r from-surface via-surface/80 to-transparent z-10" />

        {/* Right Edge Gradient Fade */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 bg-gradient-to-l from-surface via-surface/80 to-transparent z-10" />

        {/* Scrolling Track */}
        <div 
          className="animate-marquee-ltr"
          style={{ "--marquee-duration": `${durationSec}s` } as React.CSSProperties}
        >
          {marqueeItems.map((t, idx) => {
            const avatarSrc = resolveStorageUrl(t.teacher.avatarUrl);
            const tenantHref = getTenantUrl(t.subdomain);

            return (
              <div 
                key={`${t.tenantId}-${idx}`} 
                className="shrink-0 pl-3.5 sm:pl-4"
              >
                <a
                  href={tenantHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="rtl"
                  className="group/card block w-[290px] sm:w-[330px] h-[160px] sm:h-[165px] rounded-2xl border border-border-ui/80 bg-surface-hover/30 hover:bg-surface-hover/70 hover:border-primary-400 dark:hover:border-primary-500 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-3.5 sm:p-4 text-right flex flex-col justify-between"
                >
                  {/* Top: Avatar + Names + External Link */}
                  <div className="flex items-start gap-3">
                    <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-border-ui bg-primary-50 dark:bg-primary-950/60 flex items-center justify-center group-hover/card:scale-105 transition-transform mt-0.5">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={t.teacherName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary-600 to-primary-700 text-white font-black text-xs flex items-center justify-center">
                          {t.teacher.firstName ? t.teacher.firstName.charAt(0) : t.academyName.charAt(0)}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <h3 className="text-sm font-bold text-foreground leading-snug group-hover/card:text-primary-600 dark:group-hover/card:text-primary-400 transition-colors break-words">
                          {t.academyName}
                        </h3>
                        <ExternalLink className="w-3.5 h-3.5 text-muted group-hover/card:text-primary-500 shrink-0 opacity-60 group-hover/card:opacity-100 transition-all mt-0.5" />
                      </div>

                      <p className="text-xs text-muted font-medium truncate mt-0.5">
                        {t.teacherName}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Course Highlight or Subdomain */}
                  <div className="mt-2 pt-2 border-t border-border-ui/50 flex items-center gap-1.5 overflow-hidden">
                    {t.featuredCourses && t.featuredCourses.length > 0 ? (
                      <>
                        <span className="text-[10px] text-muted shrink-0 font-medium">أبرزها:</span>
                        <span className="text-[11px] font-semibold text-foreground/85 bg-surface px-2 py-0.5 rounded-md border border-border-ui/60 truncate">
                          {t.featuredCourses[0]}
                        </span>
                        {t.featuredCourses.length > 1 && (
                          <span className="text-[10px] text-muted shrink-0 font-bold">
                            +{t.featuredCourses.length - 1}
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[10px] text-muted font-mono truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                        <span className="truncate">{t.subdomain}.riwaq-academy.org</span>
                      </div>
                    )}
                  </div>

                  {/* Bottom: Metrics Row */}
                  <div className="mt-2 pt-2 border-t border-border-ui/50 flex items-center justify-between text-[11px] font-bold text-muted">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-surface text-foreground/80 border border-border-ui/50">
                        <BookOpen className="w-3 h-3 text-primary-500" />
                        <span>{t.totalCourses} {t.totalCourses === 1 ? "دورة" : "دورات"}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-surface text-foreground/80 border border-border-ui/50">
                        <Users className="w-3 h-3 text-emerald-500" />
                        <span>{t.totalStudents} طالب</span>
                      </span>
                    </div>

                    {t.avgRating ? (
                      <div className="flex items-center gap-1 text-amber-500 font-mono font-black">
                        <Star className="w-3 h-3 fill-current" />
                        <span>{t.avgRating.toFixed(1)}</span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-950/60 px-1.5 py-0.5 rounded-sm font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>معتمدة</span>
                      </span>
                    )}
                  </div>
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
