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
    <div className="w-full font-sans mb-4">
      <div
        className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-primary-50/70 dark:bg-primary-500/10 border border-primary-500/20"
        role="alert"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-8 h-8 shrink-0 rounded-lg bg-primary-600/10 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          </span>
          <div className="text-xs sm:text-sm font-medium text-foreground leading-relaxed">
            بيانات حسابك غير مكتملة:
            <span className="text-primary-600 dark:text-primary-400 font-bold"> {missing.join(" و")} </span>
            {missing.length > 1 ? "مفقودة" : "مفقود"}.
            <Link href={href} className="ms-2 text-primary-600 dark:text-primary-400 font-bold underline underline-offset-4 hover:opacity-80 inline-flex items-center min-h-[44px] py-1">
              أكملها الآن
            </Link>
          </div>
        </div>
        <button
          aria-label="إغلاق التنبيه"
          onClick={() => {
            setDismissed(true);
            localStorage.setItem(`riwaq_profile_hint_${user.id}`, "1");
          }}
          className="shrink-0 text-muted hover:text-foreground hover:bg-surface-hover w-8 h-8 rounded-lg flex items-center justify-center transition-colors min-h-[44px] min-w-[44px]"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
  );
}