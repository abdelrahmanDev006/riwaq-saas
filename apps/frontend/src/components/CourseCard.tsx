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
      className={`group flex flex-col glass-card rounded-[2.5rem] overflow-hidden relative ${isSuspended ? 'border-danger-200/50 bg-danger-50/10' : ''}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-primary-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
      
      <div className="relative h-56 w-full bg-surface-hover/50 flex items-center justify-center overflow-hidden border-b border-border-ui/50 p-2">
        <div className="absolute inset-0 bg-mesh opacity-10 mix-blend-overlay"></div>
        {course.thumbnailUrl ? (
          <div className="relative w-full h-full rounded-[2rem] overflow-hidden shadow-sm">
            <Image src={course.thumbnailUrl} alt={course.title} fill className={`object-cover transition-transform duration-700 ${isSuspended ? 'grayscale' : 'group-hover:scale-110'}`} />
          </div>
        ) : (
          <div className="w-16 h-16 rounded-[2rem] bg-primary-50/80 dark:bg-primary-500/10 border border-primary-200 dark:border-primary-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-500 shadow-sm relative z-10">
             <svg className="w-8 h-8 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
          </div>
        )}

        {isSuspended ? (
          <div className="absolute top-5 start-5 bg-danger-600/90 backdrop-blur text-white px-3 py-1.5 rounded-full text-[11px] font-bold shadow-sm">
            موقوف 🛑
          </div>
        ) : (
          <div className="absolute top-5 start-5 glass-panel px-3 py-1.5 rounded-full text-[11px] font-bold text-foreground shadow-sm">
            محاضرة مسجلة 📚
          </div>
        )}
      </div>

      <div className="p-6 md:p-8 flex flex-col flex-1 relative z-10">
        <h3 className="text-xl font-black text-foreground line-clamp-1 leading-snug group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
          {course.title}
        </h3>

        <p className="text-muted text-sm line-clamp-2 mt-3 mb-6 flex-1 leading-relaxed font-medium">
          {course.description || "لا يوجد وصف متاح لهذه المحاضرة حالياً."}
        </p>

        <div className="flex items-center justify-between pt-5 border-t border-border-ui/50">
          <span className="text-2xl font-black text-foreground">
            {Number(course.price) > 0 ? (
              <>{Number(course.price)} <span className="text-sm font-bold text-muted">ج.م</span></>
            ) : (
              <span className="text-success-600 dark:text-success-400 font-bold text-lg">مجانًا</span>
            )}
          </span>
          
          {isSuspended ? (
            <span className="text-[11px] font-bold text-danger-600 bg-danger-50 dark:bg-danger-500/10 px-3 py-1.5 rounded-xl border border-danger-200 dark:border-danger-500/20">
              الحساب موقوف
            </span>
          ) : (
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-surface-hover group-hover:bg-primary-500 group-hover:text-white text-foreground transition-all shadow-sm group-hover:shadow-primary-500/30">
              <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
