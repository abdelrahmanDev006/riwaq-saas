"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

export default function Sidebar() {
  const params = useParams();
  const tenant = params?.tenant as string || "";

  return (
    <aside className="w-72 bg-white/70 backdrop-blur-3xl border-e border-white shadow-[8px_0_30px_rgb(0,0,0,0.03)] flex flex-col z-20 transition-all">
      <div className="p-8 border-b border-white/50">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 shadow-xl shadow-indigo-200"></div>
            <div>
              <h2 className="text-2xl font-black text-slate-800 tracking-tight leading-tight">لوحة التحكم</h2>
              <p className="text-xs text-indigo-600 font-bold mt-1">بوابة المعلم</p>
            </div>
        </div>
      </div>
      <nav className="flex-1 p-6 flex flex-col gap-3">
        <Link href={`/dashboard`} className="flex items-center gap-4 px-5 py-4 rounded-2xl text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 font-bold transition-all hover:shadow-sm">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path></svg>
            <span>الطلبات المعلقة</span>
        </Link>
        <Link href={`/dashboard/courses/builder`} className="flex items-center gap-4 px-5 py-4 rounded-2xl text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 font-bold transition-all hover:shadow-sm">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
            <span>منشئ الدورات</span>
        </Link>
        <Link href={`/dashboard/students`} className="flex items-center gap-4 px-5 py-4 rounded-2xl text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 font-bold transition-all hover:shadow-sm">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
            <span>إدارة الطلاب</span>
        </Link>
      </nav>
    </aside>
  );
}
