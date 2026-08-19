"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import api from "@/lib/api";

type SubscriptionLifecycle = {
  phase: "ACTIVE" | "EXPIRING_SOON" | "GRACE_PERIOD" | "EXPIRED";
  plan: string;
  status: string;
  daysRemaining: number;
  graceDaysRemaining: number;
  isExpiringSoon: boolean;
  isGracePeriod: boolean;
  isExpired: boolean;
  isFrozen: boolean;
  message: string | null;
};

const PLAN_LABELS: Record<string, string> = {
  FREE: "المجانية",
  BASIC: "الأساسية (Basic)",
  PRO: "الاحترافية (PRO)",
  ENTERPRISE: "المنصة المستقلة (Enterprise)",
};

export default function SubscriptionLifecycleBanner() {
  const [lifecycle, setLifecycle] = useState<SubscriptionLifecycle | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const pathname = usePathname();

  const fetchSubscription = () => {
    api
      .get("/subscription")
      .then((res) => {
        if (res.data?.lifecycle) {
          setLifecycle(res.data.lifecycle);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchSubscription();
  }, [pathname]);

  if (!lifecycle || pathname === "/dashboard/subscription") return null;

  // 1. Expiring Soon (1 to 7 days before expiry)
  if (lifecycle.phase === "EXPIRING_SOON" && !dismissed) {
    const days = lifecycle.daysRemaining;
    const daysLabel = days === 1 ? "يوم واحد" : days === 2 ? "يومان" : `${days} أيام`;

    return (
      <div className="w-full px-3 md:px-6 pt-3 font-sans">
        <div
          className="max-w-7xl mx-auto flex items-center justify-between gap-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 shadow-sm"
          role="alert"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center text-lg">
              ⏳
            </span>
            <div className="text-xs md:text-sm font-bold leading-relaxed">
              <span className="font-black text-amber-700 dark:text-amber-300">تنبيه مسبق: </span>
              متبقي <span className="font-black underline">{daysLabel}</span> على انتهاء اشتراك باقتك (
              {PLAN_LABELS[lifecycle.plan] || lifecycle.plan}). يرجى التجديد لضمان استمرار الخدمة دون انقطاع.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/subscription"
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl shadow-xs transition-all whitespace-nowrap"
            >
              تجديد الاشتراك
            </Link>
            <button
              onClick={() => setDismissed(true)}
              className="w-8 h-8 rounded-lg hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center transition-colors"
              aria-label="إغلاق التنبيه"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Grace Period (1 to 3 days after expiry)
  if (lifecycle.phase === "GRACE_PERIOD") {
    const graceDays = lifecycle.graceDaysRemaining;
    const graceDaysLabel = graceDays === 1 ? "يوم واحد" : graceDays === 2 ? "يومان" : `${graceDays} أيام`;

    return (
      <div className="w-full px-3 md:px-6 pt-3 font-sans">
        <div
          className="max-w-7xl mx-auto flex items-center justify-between gap-4 p-4 rounded-2xl bg-rose-500/15 border-2 border-rose-500/40 text-rose-900 dark:text-rose-200 shadow-md animate-pulse"
          role="alert"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center text-lg">
              ⚠️
            </span>
            <div className="text-xs md:text-sm font-bold leading-relaxed">
              <span className="font-black text-rose-700 dark:text-rose-300">مهلة سماح عاجلة: </span>
              انتهت فترة اشتراكك الرسمية. تم منحك مهلة سماح{" "}
              <span className="font-black underline">{graceDaysLabel} متبقية</span> لتجديد الاشتراك قبل تجميد
              الفيديوهات وخدمات الأكاديمية تلقائياً.
            </div>
          </div>
          <Link
            href="/dashboard/subscription"
            className="shrink-0 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-md transition-all whitespace-nowrap"
          >
            تجديد الباقة فوراً 🚀
          </Link>
        </div>
      </div>
    );
  }

  // 3. Fully Expired & Frozen
  if (lifecycle.phase === "EXPIRED" || lifecycle.isFrozen) {
    return (
      <div className="w-full px-3 md:px-6 pt-3 font-sans">
        <div
          className="max-w-7xl mx-auto flex items-center justify-between gap-4 p-4 md:p-5 rounded-2xl bg-red-600 text-white shadow-lg shadow-red-600/20"
          role="alert"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 shrink-0 rounded-xl bg-white/20 text-white flex items-center justify-center text-xl">
              🚫
            </span>
            <div className="text-xs md:text-sm font-bold leading-relaxed">
              <span className="font-black text-white text-sm md:text-base block mb-0.5">
                خدمات الأكاديمية مجمدة مؤقتاً لانتهاء الاشتراك!
              </span>
              انقضت مهلة السماح وتم إيقاف تشغيل الفيديوهات واستقبال مدفوعات الطلاب. يرجى تجديد الاشتراك لإعادة تفعيل
              الأكاديمية فوراً.
            </div>
          </div>
          <Link
            href="/dashboard/subscription"
            className="shrink-0 px-6 py-3 bg-white text-red-700 hover:bg-slate-100 font-black text-xs md:text-sm rounded-xl shadow-md transition-all whitespace-nowrap"
          >
            تجديد وفك التجميد الآن
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
