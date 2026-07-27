"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import api from "@/lib/api";

interface Course {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  price: any;
}

interface CourseCardProps {
  course: Course;
  tenantSubdomain: string;
}

export default function CourseCard({ course }: CourseCardProps) {
  const [isSuspended, setIsSuspended] = useState(false);

  useEffect(() => {
    api.get("/auth/me")
      .then(res => {
        if (res.data?.user?.isSuspended) {
          setIsSuspended(true);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (isSuspended) {
      e.preventDefault();
      alert("🛑 حسابك موقوف مؤقتاً في هذه الأكاديمية. لا يمكنك الدخول لمحتوى الدورة أو الشراء. يرجى التواصل مع الدعم الفني لإعادة تفعيل الحساب.");
    }
  };

  return (
    <Link 
      href={`/courses/${course.id}`} 
      onClick={handleClick}
      className={`group flex flex-col bg-white rounded-[2rem] overflow-hidden border transition-all duration-300 ${isSuspended ? 'border-rose-200 bg-rose-50/20' : 'border-slate-200/80 shadow-sm hover:shadow-md hover:border-emerald-300'}`}
    >
      <div className="relative h-44 w-full bg-slate-50 flex items-center justify-center overflow-hidden border-b border-slate-100">
        {course.thumbnailUrl ? (
          <Image src={course.thumbnailUrl} alt={course.title} fill className={`object-cover transition-transform duration-500 ${isSuspended ? 'grayscale' : 'group-hover:scale-105'}`} />
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
             <svg className="w-7 h-7 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
          </div>
        )}

        {isSuspended ? (
          <div className="absolute top-3 start-3 bg-rose-600 text-white px-3 py-1 rounded-full text-xs font-bold shadow-sm">
            موقوف مؤقتاً 🛑
          </div>
        ) : (
          <div className="absolute top-3 start-3 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-emerald-700 shadow-sm border border-slate-200/60">
            محاضرة تعليمية 📚
          </div>
        )}
      </div>

      <div className="p-6 flex flex-col flex-1">
        <h3 className="text-lg font-black text-slate-900 line-clamp-1 leading-snug group-hover:text-emerald-600 transition-colors">
          {course.title}
        </h3>

        <p className="text-slate-600 text-xs line-clamp-2 mt-2 mb-5 flex-1 leading-relaxed font-medium">
          {course.description || "لا يوجد وصف متاح لهذه المحاضرة حالياً."}
        </p>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <span className="text-lg font-black text-slate-900">
            {Number(course.price) > 0 ? (
              <>{Number(course.price)} <span className="text-xs font-bold text-slate-500">ج.م</span></>
            ) : (
              <span className="text-emerald-600 font-bold text-sm">مجانية</span>
            )}
          </span>
          
          {isSuspended ? (
            <span className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1 rounded-xl border border-rose-200">
              الحساب موقوف
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 group-hover:text-emerald-800 group-hover:gap-2 transition-all">
              تصفح المحاضرة
              <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
