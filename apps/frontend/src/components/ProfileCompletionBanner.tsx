"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import api, { isAuthenticated } from "@/lib/api";

type MeUser = {
  id: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
};

export default function ProfileCompletionBanner({ href }: { href: string }) {
  const [user, setUser] = useState<MeUser | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const pathname = usePathname();

  const loadUser = () => {
    if (!isAuthenticated()) {
      setUser(null);
      return;
    }
    api
      .get("/auth/me")
      .then((res) => {
        const u = res.data?.user as MeUser | undefined;
        if (!u || u.role === "SUPER_ADMIN") return;
        setUser(u);
        setDismissed(localStorage.getItem(`riwaq_profile_hint_${u.id}`) === "1");
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadUser();
    const handler = () => loadUser();
    window.addEventListener("riwaq_profile_updated", handler);
    return () => window.removeEventListener("riwaq_profile_updated", handler);
  }, [pathname]);

  if (!user || dismissed || pathname === href) return null;

  const missing: string[] = [];
  if (!user.phone || !user.phone.trim()) missing.push("رقم الهاتف");
  if (missing.length === 0) return null;

  return (
    <div className="w-full px-3 md:px-6 pt-3 font-sans">
      <div
        className="max-w-7xl mx-auto flex items-start gap-3 sm:gap-4 p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 shadow-sm"
        role="alert"
      >
        <span className="w-10 h-10 shrink-0 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
        </span>
        <div className="flex-1 min-w-0 text-sm font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
          بيانات بروفايلك غير مكتملة:
          <span className="text-blue-600 dark:text-blue-400 font-black"> {missing.join(" و")} </span>
          {missing.length > 1 ? "مفقودة" : "مفقود"}.
          <Link href={href} className="ms-2 text-blue-600 dark:text-blue-400 font-black underline underline-offset-4 hover:opacity-80 whitespace-nowrap">
            أكملها الآن
          </Link>
        </div>
        <button
          aria-label="إغلاق التنبيه"
          onClick={() => {
            setDismissed(true);
            localStorage.setItem(`riwaq_profile_hint_${user.id}`, "1");
          }}
          className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 w-8 h-8 rounded-lg flex items-center justify-center transition-all font-black"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div className="h-4"></div>
    </div>
  );
}