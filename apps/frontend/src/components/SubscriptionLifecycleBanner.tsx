"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Bell, AlertCircle, AlertTriangle, X } from "lucide-react";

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
  ULTRA: "الترا (ULTRA)",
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
      <div className="w-full font-sans mb-4">
        <div
          className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-slate-800 dark:text-blue-100 shadow-xs"
          role="alert"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 shrink-0 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </span>
            <div className="text-xs sm:text-sm font-medium leading-relaxed">
              <span className="font-bold text-blue-600 dark:text-blue-400">تنبيه موعد التجديد: </span>
              متبقي <span className="font-bold underline">{daysLabel}</span> على انتهاء اشتراك باقتك (
              {PLAN_LABELS[lifecycle.plan] || lifecycle.plan}). يرجى التجديد لضمان استمرار الخدمة دون انقطاع.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/subscription"
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs transition-colors whitespace-nowrap"
            >
              تجديد الاشتراك
            </Link>
            <button
              onClick={() => setDismissed(true)}
              className="w-7 h-7 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition-colors"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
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
          className="max-w-7xl mx-auto flex items-center justify-between gap-4 p-4 rounded-2xl bg-blue-900 text-white border border-blue-700 shadow-md"
          role="alert"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-xl bg-blue-800 text-blue-200 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="text-xs md:text-sm font-bold leading-relaxed text-blue-50">
              <span className="font-black text-white">مهلة سماح عاجلة: </span>
              انتهت فترة اشتراكك الرسمية. تم منحك مهلة سماح{" "}
              <span className="font-black underline text-white">{graceDaysLabel} متبقية</span> لتجديد الاشتراك قبل إيقاف تعديلات الأكاديمية.
              توقف تسجيل الطلاب والمبيعات الجديدة، ويستمر الطلاب المسجلون في دراسة كورساتهم.
            </div>
          </div>
          <Link
            href="/dashboard/subscription"
            className="shrink-0 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl shadow-md transition-all whitespace-nowrap"
          >
            تجديد الباقة فوراً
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
          className="max-w-7xl mx-auto flex items-center justify-between gap-4 p-4 md:p-5 rounded-2xl bg-slate-900 text-white border border-blue-900/50 shadow-lg shadow-blue-950/20"
          role="alert"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 shrink-0 rounded-xl bg-blue-600 text-white flex items-center justify-center text-xl">
              <AlertCircle className="w-6 h-6" />
            </span>
            <div className="text-xs md:text-sm font-bold leading-relaxed text-slate-200">
              <span className="font-black text-white text-sm md:text-base block mb-0.5">
                خدمات الأكاديمية مجمدة مؤقتاً لانتهاء الاشتراك!
              </span>
              انقضت مهلة السماح وتوقف تسجيل الطلاب والمبيعات والتعديلات. يستمر الطلاب المسجلون في مشاهدة كورساتهم.
              راجع الإيصالات القديمة وجدّد الاشتراك لإعادة فتح الأكاديمية.
            </div>
          </div>
          <Link
            href="/dashboard/subscription"
            className="shrink-0 px-6 py-3 bg-blue-600 text-white hover:bg-blue-700 font-black text-xs md:text-sm rounded-xl shadow-md transition-all whitespace-nowrap"
          >
            تجديد وفك التجميد الآن
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
