"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between relative font-sans" dir="rtl">
      <div className="absolute inset-0 z-0 bg-mesh opacity-30 pointer-events-none"></div>
      {/* Top Header Navigation */}
      <header className="w-full bg-surface glass-panel border-b border-border-ui sticky top-0 z-40 backdrop-blur-md bg-surface glass-panel/90">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 rounded-2xl overflow-hidden border border-primary-500/30 group-hover:border-primary-600 transition-colors shadow-sm">
              <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
            </div>
            <span className="text-2xl font-black text-foreground tracking-tight">منصة رِواق التعليمية</span>
          </Link>

          <div className="flex items-center gap-4">
            <Link href="/login" className="px-5 py-2.5 text-xs font-bold text-foreground hover:text-primary-700 transition-colors">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="px-6 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl text-xs font-black shadow-md shadow-primary-500/20 transition-all">
              إنشاء أكاديمية مجاناً
            </Link>
          </div>
        </div>
      </header>

      {/* Main Pricing Content */}
      <main className="py-16 px-6 max-w-7xl mx-auto w-full space-y-16">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <span className="px-4 py-1.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 text-xs font-black">
            باقات مرنة تناسب طموحك 🏷️
          </span>
          <h1 className="text-4xl md:text-6xl font-black text-foreground tracking-tight">
            اختر الباقة المناسبة لأكاديميتك
          </h1>
          <p className="text-muted text-base md:text-lg font-medium leading-relaxed">
            ابدأ مجاناً وبدون أي بطاقة ائتمان، وقم بالترقية عندما تنمو أكاديميتك ويزداد عدد طلابك.
          </p>

          {/* Toggle Monthly/Yearly */}
          <div className="pt-6 flex items-center justify-center gap-4">
            <span className={`text-sm font-extrabold ${billingCycle === "monthly" ? "text-foreground" : "text-muted"}`}>اشتراك شهري</span>
            <button
              type="button"
              onClick={() => setBillingCycle(prev => prev === "monthly" ? "yearly" : "monthly")}
              className="w-16 h-9 rounded-full bg-surface-hover border border-border-ui p-1 flex items-center transition-all cursor-pointer shadow-inner"
            >
              <div className={`w-7 h-7 rounded-full bg-primary-600 transition-transform shadow-md ${billingCycle === "yearly" ? "translate-x-[-28px]" : ""}`}></div>
            </button>
            <span className={`text-sm font-extrabold ${billingCycle === "yearly" ? "text-foreground" : "text-muted"}`}>
              اشتراك سنوي <span className="text-xs text-primary-700 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-full border border-primary-500/20 font-black">(وفر شهرين مجاناً 🎁)</span>
            </span>
          </div>
        </div>

        {/* Pricing Cards Grid (4 Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {/* FREE TRIAL PLAN */}
          <div className="glass-card border border-border-ui rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 shadow-sm hover:shadow-xl transition-all duration-300">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">تجربة مجانية 🎁</span>
                <span className="px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-black rounded-full border border-amber-500/20">7 أيام تجربة</span>
              </div>
              <div>
                <span className="text-5xl font-black text-foreground">0</span>
                <span className="text-muted font-bold text-sm"> ج.م / 7 أيام تجريبية</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                تجربة كاملة ومجانية لمنصة رِواق لمدة 7 أيام لاختبار المنصة مع طلابك قبل الترقية.
              </p>

              <div className="border-t border-border-ui/60 pt-6 space-y-3 text-xs text-foreground font-bold">
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> تجربة مجانية لمدة 7 أيام</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> نطاق فرعي خاص بالأكاديمية</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> إنشاء كورس تعليمي لطلابك</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> استقبال التحويلات المباشرة</div>
              </div>
            </div>

            <Link
              href="/register?plan=FREE"
              className="w-full py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-xs text-center transition-all shadow-md hover:scale-105"
            >
              ابدأ تجربتك المجانية
            </Link>
          </div>

          {/* BASIC PLAN */}
          <div className="glass-card border border-border-ui rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 shadow-sm hover:shadow-xl transition-all duration-300">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest">الباقة الأساسية</span>
                <span className="px-3 py-1 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-[11px] font-bold rounded-full">للمبتدئين</span>
              </div>
              <div>
                <span className="text-5xl font-black text-foreground font-sans">{billingCycle === "monthly" ? "499" : "4,990"}</span>
                <span className="text-muted font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                انطلاقة ممتازة للمدرسين الراغبين في تقديم كورسات متعددة لطلابهم.
              </p>

              <div className="border-t border-border-ui/60 pt-6 space-y-3 text-xs text-foreground font-bold">
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> إنشاء حتى 5 كورسات</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> حتى 500 طالب نشط</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> إنشاء كوبونات خصم</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> كويزات واختبارات MCQ ومقالي</div>
              </div>
            </div>

            <Link
              href="/register?plan=BASIC"
              className="w-full py-3.5 bg-surface-hover hover:bg-border-ui text-foreground rounded-2xl font-black text-xs text-center border border-border-ui transition-colors shadow-sm"
            >
              اشترك في الأساسية ⚡
            </Link>
          </div>

          {/* PRO PLAN (Featured) */}
          <div className="glass-card border-2 border-primary-500 rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 relative shadow-2xl shadow-primary-500/10 transform lg:-translate-y-2 bg-gradient-to-b from-primary-500/5 to-transparent">
            <span className="absolute -top-4 right-6 bg-gradient-to-r from-primary-600 to-primary-500 text-white text-[11px] font-black uppercase tracking-wider px-4 py-1.5 rounded-full shadow-md">
              الأكثر طلباً وشعبية ⚡
            </span>

            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest">الباقة الاحترافية PRO</span>
                <span className="px-3 py-1 bg-primary-500/20 text-primary-600 dark:text-primary-400 text-[11px] font-black rounded-full">للمحترفين</span>
              </div>
              <div>
                <span className="text-5xl font-black text-foreground font-sans">{billingCycle === "monthly" ? "999" : "9,990"}</span>
                <span className="text-muted font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                الخيار المكتمل للمعلمين الأكاديميين للتوسع واستقبال الآلاف من الطلاب.
              </p>

              <div className="border-t border-border-ui/60 pt-6 space-y-3 text-xs text-foreground font-bold">
                <div className="flex items-center gap-2.5 text-primary-600 dark:text-primary-400 font-black"><span className="font-black">✓</span> إنشاء حتى 25 كورس تعليمي</div>
                <div className="flex items-center gap-2.5 text-primary-600 dark:text-primary-400 font-black"><span className="font-black">✓</span> دعم حتى 3,000 طالب نشط</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> إضافة معلمين مساعدين</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> حماية فائقة ضد القرصنة والتسريب</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> إحصائيات متقدمة وتقارير المبيعات</div>
              </div>
            </div>

            <Link
              href="/register?plan=PRO"
              className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-xs text-center shadow-lg shadow-primary-500/25 transition-all hover:scale-105"
            >
              اشترك في الباقة الاحترافية 🚀
            </Link>
          </div>

          {/* ENTERPRISE PLAN */}
          <div className="glass-card border border-border-ui rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 shadow-sm hover:shadow-xl transition-all duration-300">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">الباقة الشاملة</span>
                <span className="px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-bold rounded-full">للمؤسسات</span>
              </div>
              <div>
                <span className="text-5xl font-black text-foreground font-sans">{billingCycle === "monthly" ? "2,499" : "24,990"}</span>
                <span className="text-muted font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                للمراكز والمؤسسات الكبرى التي تحتاج سعة غير محدودة ودومين خاص.
              </p>

              <div className="border-t border-border-ui/60 pt-6 space-y-3 text-xs text-foreground font-bold">
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> كورسات ودروس غير محدودة</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> طلاب غير محدودين</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> ربط نطاق خاص كامل (Custom Domain)</div>
                <div className="flex items-center gap-2.5"><span className="text-primary-600 font-black">✓</span> مدرب شخصي ودعم VIP على مدار 24/7</div>
              </div>
            </div>

            <Link
              href="/register?plan=ENTERPRISE"
              className="w-full py-3.5 bg-surface-hover hover:bg-border-ui text-foreground rounded-2xl font-black text-xs text-center border border-border-ui transition-colors shadow-sm"
            >
              اشترك في الباقة الشاملة 👑
            </Link>
          </div>
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="w-full border-t border-border-ui bg-surface glass-panel py-8 px-6 text-center text-xs text-muted font-medium">
        جميع الحقوق محفوظة © {new Date().getFullYear()} منصة رِواق التعليمية.
      </footer>
    </div>
  );
}
