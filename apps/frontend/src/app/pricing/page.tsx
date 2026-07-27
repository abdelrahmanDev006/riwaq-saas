"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between" dir="rtl">
      {/* Top Header Navigation */}
      <header className="w-full bg-white border-b border-slate-200/80 sticky top-0 z-40 backdrop-blur-md bg-white/90">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-emerald-500/30 group-hover:border-emerald-600 transition-colors shadow-sm">
              <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
            </div>
            <span className="text-2xl font-black text-slate-900 tracking-tight">رِواق</span>
          </Link>

          <div className="flex items-center gap-4">
            <Link href="/login" className="px-5 py-2.5 text-xs font-bold text-slate-700 hover:text-emerald-700 transition-colors">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all">
              إنشاء أكاديمية مجاناً
            </Link>
          </div>
        </div>
      </header>

      {/* Main Pricing Content */}
      <main className="py-20 px-6 max-w-7xl mx-auto w-full space-y-16">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <span className="px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black">
            باقات مرنة تناسب طموحك 🏷️
          </span>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 tracking-tight">
            اختر الباقة المناسبة لأكاديميتك
          </h1>
          <p className="text-slate-600 text-base md:text-lg font-medium leading-relaxed">
            ابدأ مجاناً وبدون أي بطاقة ائتمان، وقم بالترقية عندما تنمو أكاديميتك ويزداد عدد طلابك.
          </p>

          {/* Toggle Monthly/Yearly */}
          <div className="pt-6 flex items-center justify-center gap-4">
            <span className={`text-sm font-extrabold ${billingCycle === "monthly" ? "text-slate-900" : "text-slate-400"}`}>اشتراك شهري</span>
            <button
              type="button"
              onClick={() => setBillingCycle(prev => prev === "monthly" ? "yearly" : "monthly")}
              className="w-16 h-9 rounded-full bg-slate-200 border border-slate-300 p-1 flex items-center transition-all cursor-pointer shadow-inner"
            >
              <div className={`w-7 h-7 rounded-full bg-emerald-600 transition-transform shadow-md ${billingCycle === "yearly" ? "translate-x-[-28px]" : ""}`}></div>
            </button>
            <span className={`text-sm font-extrabold ${billingCycle === "yearly" ? "text-slate-900" : "text-slate-400"}`}>
              اشتراك سنوي <span className="text-xs text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200 font-bold">(خصم 20% 🎁)</span>
            </span>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {/* FREE PLAN */}
          <div className="bg-white border border-slate-200/90 rounded-[2.5rem] p-8 md:p-10 flex flex-col justify-between space-y-8 shadow-sm hover:shadow-xl transition-all duration-300">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-slate-400 uppercase tracking-widest">الباقة البداية</span>
                <span className="px-3 py-1 bg-slate-100 text-slate-700 text-[11px] font-bold rounded-full">تنسيق ميسر</span>
              </div>
              <div>
                <span className="text-5xl font-black text-slate-900">0</span>
                <span className="text-slate-500 font-bold text-sm"> ج.م / شهرياً</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                مثالية المعلمين المبتدئين لتجربة إطلاق أول كورس واستكشاف مزايا رِواق.
              </p>

              <div className="border-t border-slate-100 pt-6 space-y-3.5 text-xs text-slate-700 font-bold">
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> نطاق فرعي خاص باسم الأكاديمية</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> إنشاء حتى 3 دورات تدريبية</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> دعم حتى 50 طالب نشط</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> استقبال فودافون كاش وإنستا باي</div>
              </div>
            </div>

            <Link
              href="/register?plan=FREE"
              className="w-full py-4 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-2xl font-black text-xs text-center border border-slate-200 transition-colors shadow-sm"
            >
              ابدأ مجاناً الآن
            </Link>
          </div>

          {/* PRO PLAN (Featured) */}
          <div className="bg-gradient-to-b from-emerald-50/90 via-white to-white border-2 border-emerald-500 rounded-[2.5rem] p-8 md:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl shadow-emerald-500/10 transform md:-translate-y-3">
            <span className="absolute -top-4 right-8 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] font-black uppercase tracking-wider px-4 py-1.5 rounded-full shadow-md">
              الأكثر طلباً وشعبية ⚡
            </span>

            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-emerald-700 uppercase tracking-widest">الباقة الاحترافية PRO</span>
                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-full">للمحترفين</span>
              </div>
              <div>
                <span className="text-5xl font-black text-slate-900 font-sans">{billingCycle === "monthly" ? "299" : "2,990"}</span>
                <span className="text-slate-500 font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                الخيار المتكامل للمدرسين والمراكز للتوسع واستقبال عدد غير محدود من الطلاب.
              </p>

              <div className="border-t border-slate-100 pt-6 space-y-3.5 text-xs text-slate-800 font-bold">
                <div className="flex items-center gap-3 text-emerald-700"><span className="font-black">✓</span> عدد دورات ودروس غير محدود</div>
                <div className="flex items-center gap-3 text-emerald-700"><span className="font-black">✓</span> عدد طلاب غير محدود</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> 0% عمولة على المبيعات</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> تقارير أرباح وإحصائيات حية</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> حماية فائقة ضد القرصنة والتسريب</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> دعم فني أولوية 24/7</div>
              </div>
            </div>

            <Link
              href="/register?plan=PRO"
              className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xs text-center shadow-md shadow-emerald-600/20 transition-all"
            >
              اشترك في الباقة الاحترافية 🚀
            </Link>
          </div>

          {/* ENTERPRISE PLAN */}
          <div className="bg-white border border-slate-200/90 rounded-[2.5rem] p-8 md:p-10 flex flex-col justify-between space-y-8 shadow-sm hover:shadow-xl transition-all duration-300">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-purple-700 uppercase tracking-widest">باقة المؤسسات</span>
                <span className="px-3 py-1 bg-purple-50 text-purple-700 text-[11px] font-bold rounded-full">للمؤسسات</span>
              </div>
              <div>
                <span className="text-5xl font-black text-slate-900 font-sans">{billingCycle === "monthly" ? "799" : "7,990"}</span>
                <span className="text-slate-500 font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                للمدارس والجامعات الرقمية التي تحتاج نطاق خاص مخصص وبنية منفصلة.
              </p>

              <div className="border-t border-slate-100 pt-6 space-y-3.5 text-xs text-slate-700 font-bold">
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> جميع مميزات الباقة الاحترافية</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> ربط نطاق خاص كامل (Custom Domain)</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> سيرفرات مخصصة فائقة السرعة</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> مدير حساب شخصي مخصص 24/7</div>
                <div className="flex items-center gap-3"><span className="text-emerald-600 font-black">✓</span> تخصيص كامل للهوية والألوان</div>
              </div>
            </div>

            <Link
              href="/register?plan=ENTERPRISE"
              className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black text-xs text-center transition-colors shadow-sm"
            >
              اشترك في باقة المؤسسات
            </Link>
          </div>
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="w-full border-t border-slate-200 bg-white py-8 px-6 text-center text-xs text-slate-500 font-medium">
        جميع الحقوق محفوظة © {new Date().getFullYear()} منصة رِواق التعليمية.
      </footer>
    </div>
  );
}
