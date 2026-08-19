"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import SubscriptionLifecycleBanner from "./SubscriptionLifecycleBanner";
import ProfileCompletionBanner from "./ProfileCompletionBanner";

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

export default function DashboardGuard({ children }: { children: React.ReactNode }) {
  const [lifecycle, setLifecycle] = useState<SubscriptionLifecycle | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    api
      .get("/subscription")
      .then((res) => {
        if (res.data?.lifecycle) {
          setLifecycle(res.data.lifecycle);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [pathname]);

  const isSubscriptionPage = pathname === "/dashboard/subscription";

  // If frozen and trying to access any dashboard page other than /dashboard/subscription
  if (!loading && lifecycle?.isFrozen && !isSubscriptionPage) {
    return (
      <div className="space-y-6">
        <SubscriptionLifecycleBanner />

        <div className="w-full max-w-4xl mx-auto my-8 p-8 md:p-12 rounded-[2.5rem] bg-gradient-to-b from-card to-background border-2 border-red-500/30 shadow-2xl text-center flex flex-col items-center relative overflow-hidden">
          <div className="absolute inset-0 bg-red-500/5 mix-blend-overlay pointer-events-none"></div>

          {/* Animated Lock Icon */}
          <div className="w-24 h-24 rounded-full bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 flex items-center justify-center text-4xl mb-6 shadow-inner animate-bounce">
            🔒
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight mb-3">
            لوحة تحكم الأكاديمية مغلقة ومجمدة
          </h1>

          <p className="text-muted-foreground text-sm md:text-base max-w-2xl leading-relaxed mb-8">
            انتهت فترة اشتراك باقتك وانقضت مهلة السماح المحددة بـ 3 أيام. تم قفل التعديلات وإضافة الدروس وإدارة الطلاب
            وتشغيل الفيديوهات مؤقتاً حتى يتم سداد رسوم التجديد.
          </p>

          {/* Status grid */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mb-8 text-right">
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <span className="text-red-500 font-bold text-lg">🚫</span>
              <div className="text-xs md:text-sm font-bold text-foreground">
                إضافة أو تعديل الكورسات والدروس (معطل)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <span className="text-red-500 font-bold text-lg">🚫</span>
              <div className="text-xs md:text-sm font-bold text-foreground">
                بث ومشاهدة الفيديوهات للطلاب (معطل)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <span className="text-red-500 font-bold text-lg">🚫</span>
              <div className="text-xs md:text-sm font-bold text-foreground">
                استقبال إيصالات شراء الطلاب الجدد (معطل)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3">
              <span className="text-emerald-500 font-bold text-lg">✅</span>
              <div className="text-xs md:text-sm font-bold text-emerald-700 dark:text-emerald-300">
                جميع بياناتك وكورساتك وطلابك محفوظة 100%
              </div>
            </div>
          </div>

          {/* Action button */}
          <Link
            href="/dashboard/subscription"
            className="px-8 py-4 bg-red-600 hover:bg-red-700 text-white font-black text-sm md:text-base rounded-2xl shadow-xl shadow-red-600/30 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
          >
            <span>تجديد الاشتراك وفك التجميد الآن</span>
            <span>🚀</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SubscriptionLifecycleBanner />
      <ProfileCompletionBanner href="/dashboard/settings" />
      {children}
    </div>
  );
}
