"use client";

import { useEffect, useState } from "react";
import { Search, X, Filter } from "lucide-react";
import api, { isAuthenticated } from "@/lib/api";
import CourseCard from "./CourseCard";

type PublicCourse = {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  price: number | string;
  avgRating?: number | null;
  ratingCount?: number;
};

type SortKey = "newest" | "price_asc" | "price_desc" | "rating";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "الأحدث" },
  { value: "price_asc", label: "السعر: من الأقل" },
  { value: "price_desc", label: "السعر: من الأعلى" },
  { value: "rating", label: "الأعلى تقييماً" },
];

interface CourseCatalogueProps {
  subdomain: string;
  initialCourses: PublicCourse[];
  initialTotal: number;
}

export default function CourseCatalogue({ subdomain, initialCourses, initialTotal }: CourseCatalogueProps) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [freeOnly, setFreeOnly] = useState(false);
  const [courses, setCourses] = useState<PublicCourse[]>(initialCourses);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  // Single per-page fetch instead of one /auth/me per course card (40 courses
  // used to mean 40 requests per landing view).
  const [isSuspended, setIsSuspended] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) return;
    api.get("/auth/me")
      .then((res) => {
        if (res.data?.user?.isSuspended) setIsSuspended(true);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = query.trim();
      if (!q && sort === "newest" && !freeOnly) {
        setCourses(initialCourses);
        setTotal(initialTotal);
        setLoading(false);
        return;
      }
      setLoading(true);
      const params: Record<string, string> = { sort };
      if (q) params.q = q;
      if (freeOnly) params.free = "1";
      api
        .get(`/public/tenants/${subdomain}`, { params })
        .then((res) => {
          setCourses(res.data?.tenant?.courses || []);
          setTotal(res.data?.meta?.courses?.total || 0);
        })
        .catch(() => {
          setCourses([]);
          setTotal(0);
        })
        .finally(() => setLoading(false));
    }, 400);

    return () => clearTimeout(timer);
  }, [query, sort, freeOnly, subdomain, initialCourses, initialTotal]);

  return (
    <div>
      {/* Toolbar */}
      <div className="pt-8 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
          <input
            id="course-search"
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن محاضرة بالاسم..."
            aria-label="ابحث عن محاضرة بالاسم"
            className="w-full bg-surface border border-border-ui rounded-xl ps-11 pe-10 py-3 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors min-h-[44px]"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute end-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Filter className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="ترتيب النتائج"
              className="appearance-none bg-surface border border-border-ui rounded-xl ps-10 pe-8 py-3 text-sm font-semibold text-foreground cursor-pointer focus:outline-none focus:border-primary-500 transition-colors min-h-[44px]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <svg className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"></path>
            </svg>
          </div>

          <button
            onClick={() => setFreeOnly((v) => !v)}
            className={`px-5 py-3 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap min-h-[44px] ${
              freeOnly
                ? "bg-primary-600 text-white border-primary-600"
                : "bg-surface border-border-ui text-foreground hover:border-primary-400"
            }`}
          >
            مجانية فقط
          </button>
        </div>
      </div>

      {/* Count */}
      <div className="flex items-center justify-between pt-8 border-b border-border-ui pb-4">
        <span className="text-sm font-semibold text-foreground bg-surface border border-border-ui px-4 py-2 rounded-xl">
          {loading ? "جارٍ البحث..." : `${total} ${total === 1 ? "محاضرة" : total === 2 ? "محاضرتان" : total <= 10 ? "محاضرات" : "محاضرة"} متاحة`}
        </span>
      </div>

      {/* Grid */}
      {courses.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-8">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} tenantSubdomain={subdomain} isSuspended={isSuspended} />
          ))}
        </div>
      ) : (
        <div className="bg-surface border border-border-ui rounded-2xl p-16 text-center flex flex-col items-center justify-center mt-8">
          <div className="w-16 h-16 bg-surface-hover text-muted rounded-2xl flex items-center justify-center mb-4">
            <Search className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-foreground mb-2">
            {loading ? "جارٍ البحث..." : "لا توجد نتائج مطابقة"}
          </h3>
          <p className="text-muted font-medium text-sm max-w-md">
            جرّب كلمة بحث مختلفة أو أزل عوامل التصفية لعرض المزيد من المحاضرات.
          </p>
        </div>
      )}
    </div>
  );
}