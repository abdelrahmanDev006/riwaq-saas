"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";

export default function SaaSLandingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-emerald-500 selection:text-white overflow-x-hidden relative">
      {/* Background Subtle Gradient & Mesh Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-emerald-500/10 via-indigo-500/5 to-transparent blur-[140px] pointer-events-none"></div>
      <div className="absolute top-[40%] right-[-10%] w-[500px] h-[500px] bg-teal-500/10 rounded-full blur-[160px] pointer-events-none"></div>

      {/* Floating Navigation Bar */}
      <div className="sticky top-3 md:top-4 z-50 max-w-7xl mx-auto px-4 sm:px-6 pointer-events-auto">
        <nav className="w-full bg-white/90 backdrop-blur-2xl border border-slate-200/90 shadow-xl shadow-slate-200/40 rounded-3xl transition-all duration-300 px-6 py-3.5 flex justify-between items-center">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3.5 group">
            <div className="relative w-10 h-10 rounded-2xl overflow-hidden border border-emerald-500/30 group-hover:border-emerald-600 transition-all shadow-md shadow-emerald-500/10 group-hover:scale-105">
              <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg md:text-xl font-black text-slate-900 tracking-tight group-hover:text-emerald-600 transition-colors leading-tight">
                منصة رِواق
              </span>
              <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest font-mono">
                Riwaq SaaS
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <a href="#features" className="px-4 py-2 rounded-xl hover:bg-slate-100/80 hover:text-slate-900 transition-all">المميزات</a>
            <a href="#how-it-works" className="px-4 py-2 rounded-xl hover:bg-slate-100/80 hover:text-slate-900 transition-all">كيف تعمل</a>
            <a href="#pricing" className="px-4 py-2 rounded-xl hover:bg-slate-100/80 hover:text-slate-900 transition-all">الأسعار والباقات</a>
          </div>

          {/* Auth Actions */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all"
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/register"
              className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-2xl shadow-md shadow-emerald-600/20 hover:shadow-emerald-600/30 hover:scale-[1.02] active:scale-95 transition-all"
            >
              أنشئ أكاديميتك مجاناً 🚀
            </Link>
          </div>
        </nav>
      </div>

      {/* HERO SECTION */}
      <section className="relative pt-16 pb-24 md:pt-24 md:pb-32 px-6">
        <div className="max-w-6xl mx-auto text-center space-y-8 relative z-10">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-emerald-50 border border-emerald-200/80 shadow-sm animate-bounce-slow">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            <span className="text-xs md:text-sm font-bold text-emerald-700">
              الجيل الجديد لتعليم الدورات والمنصات الرقمية ⚡
            </span>
          </div>

          {/* Headline */}
          <h1 className="text-5xl md:text-7xl xl:text-8xl font-black text-slate-900 leading-[1.15] tracking-tight">
            أنشئ أكاديميتك التعليمية <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 bg-clip-text text-transparent">
              المستقلة في أقل من دقيقة
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-2xl text-slate-600 font-medium max-w-3xl mx-auto leading-relaxed">
            احصل على نظام تعليمي سحابي متكامل بنطاقك الخاص، تحويلات بنكية مباشرة، حماية محتوى الفيديو، وإدارة فائقة للطلاب والدورات.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              href="/register"
              className="w-full sm:w-auto px-10 py-5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-emerald-600/25 hover:scale-105 transition-all flex items-center justify-center gap-3"
            >
              <span>ابدأ تجربتك المجانية الآن</span>
              <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
            </Link>
            <a
              href="#pricing"
              className="w-full sm:w-auto px-8 py-5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-2xl font-bold text-lg shadow-sm transition-all"
            >
              استعرض الأسعار والباقات 🏷️
            </a>
          </div>

          {/* Real-time Platform Live Mockup Showcase */}
          <div className="pt-12 relative max-w-5xl mx-auto">
            <div className="relative rounded-[2.5rem] p-3 bg-gradient-to-b from-white via-slate-100 to-slate-200/50 border border-slate-200/80 shadow-2xl shadow-slate-300/60 overflow-hidden group">
              <div className="bg-white rounded-[2rem] p-6 md:p-8 space-y-6 text-start border border-slate-100 shadow-sm">
                {/* Mockup Header Bar */}
                <div className="flex items-center justify-between pb-6 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="flex gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-rose-400 inline-block"></span>
                      <span className="w-3 h-3 rounded-full bg-amber-400 inline-block"></span>
                      <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block"></span>
                    </div>
                    <span className="text-xs font-mono text-slate-600 bg-slate-100 px-3 py-1 rounded-full border border-slate-200" dir="ltr">
                      https://abdo.riwaq.com/dashboard
                    </span>
                  </div>
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-full">
                    لوحة تحكم المعلم (المباشرة)
                  </span>
                </div>

                {/* Mockup Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/70">
                    <p className="text-xs font-bold text-slate-500">مبيعات اليوم</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">4,850 ج.م</p>
                    <span className="text-[10px] text-emerald-600 font-bold">↑ +24% مقارنة بالأمس</span>
                  </div>
                  <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/70">
                    <p className="text-xs font-bold text-slate-500">الطلاب المشتركين</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">1,240 طالب</p>
                    <span className="text-[10px] text-indigo-600 font-bold">18 طالب جديد اليوم</span>
                  </div>
                  <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/70">
                    <p className="text-xs font-bold text-slate-500">إجمالي الدورات</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">8 دورات نشطة</p>
                    <span className="text-[10px] text-purple-600 font-bold">تقييم ممتاز 4.9 ★</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE STATS COUNTER BAR */}
      <section className="border-y border-slate-200 bg-white py-12 px-6 shadow-sm">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          <div className="space-y-1">
            <p className="text-3xl md:text-5xl font-black text-emerald-600 font-mono">+500</p>
            <p className="text-xs md:text-sm font-bold text-slate-500">أكاديمية تعليمية مسجلة</p>
          </div>
          <div className="space-y-1">
            <p className="text-3xl md:text-5xl font-black text-teal-600 font-mono">+50,000</p>
            <p className="text-xs md:text-sm font-bold text-slate-500">طالب يتعلم يومياً</p>
          </div>
          <div className="space-y-1">
            <p className="text-3xl md:text-5xl font-black text-indigo-600 font-mono">+12,000</p>
            <p className="text-xs md:text-sm font-bold text-slate-500">دورة وحصة تدريبية</p>
          </div>
          <div className="space-y-1">
            <p className="text-3xl md:text-5xl font-black text-purple-600 font-mono">99.9%</p>
            <p className="text-xs md:text-sm font-bold text-slate-500">سرعة وتوفر الخدمة</p>
          </div>
        </div>
      </section>

      {/* CORE FEATURES SECTION */}
      <section id="features" className="py-24 px-6 max-w-7xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight">
            كل ما تحتاجه لإدارة أكاديميتك بنجاح 💎
          </h2>
          <p className="text-slate-600 text-base md:text-lg max-w-2xl mx-auto font-medium">
            صُممت منصة رِواق لتوفر لك تجربة معلم احترافية بدون تعقيدات تقنية.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Feature 1 */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 space-y-4 shadow-sm hover:shadow-xl hover:border-emerald-500/40 transition-all hover:scale-[1.02] group">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center text-2xl font-bold group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              🌐
            </div>
            <h3 className="text-2xl font-black text-slate-900">نطاق فرعي خاص واستقلالية</h3>
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              احصل على نطاق فرعي خاص باسم أكاديميتك (e.g. `yourname.riwaq.com`) مع عزل تام لبياناتك ودوراتك عن الآخرين.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 space-y-4 shadow-sm hover:shadow-xl hover:border-teal-500/40 transition-all hover:scale-[1.02] group">
            <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200 text-teal-600 flex items-center justify-center text-2xl font-bold group-hover:bg-teal-600 group-hover:text-white transition-colors">
              💳
            </div>
            <h3 className="text-2xl font-black text-slate-900">تحويلات بنكية مباشرة</h3>
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              استقبل اشتراكات الطلاب عبر رفع صور إيصالات التحويل البنكي مع إمكانية المراجعة والقبول الفوري بضغطة زر.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 space-y-4 shadow-sm hover:shadow-xl hover:border-indigo-500/40 transition-all hover:scale-[1.02] group">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center text-2xl font-bold group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              🎬
            </div>
            <h3 className="text-2xl font-black text-slate-900">بناء الدورات والمحاضرات</h3>
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              مُنشئ دورات مرن لتقسيم المنهج إلى فصول ودروس مع إمكانية إضافة وصف وملاحظات مخصصة لكل حصة.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 space-y-4 shadow-sm hover:shadow-xl hover:border-purple-500/40 transition-all hover:scale-[1.02] group">
            <div className="w-14 h-14 rounded-2xl bg-purple-50 border border-purple-200 text-purple-600 flex items-center justify-center text-2xl font-bold group-hover:bg-purple-600 group-hover:text-white transition-colors">
              ⭐
            </div>
            <h3 className="text-2xl font-black text-slate-900">تقييمات وآراء الطلاب</h3>
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              نظام تقييمات موثق يتيح للطلاب كتابة آرائهم حول دوراتك، مع الحفاظ التام على بقاء التقييمات حتى عند حذف الحسابات.
            </p>
          </div>

          {/* Feature 5 */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 space-y-4 shadow-sm hover:shadow-xl hover:border-pink-500/40 transition-all hover:scale-[1.02] group">
            <div className="w-14 h-14 rounded-2xl bg-pink-50 border border-pink-200 text-pink-600 flex items-center justify-center text-2xl font-bold group-hover:bg-pink-600 group-hover:text-white transition-colors">
              📊
            </div>
            <h3 className="text-2xl font-black text-slate-900">لوحة تحكم وتحليلات حية</h3>
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              تابع أعداد أداء الطلاب، نسب إنجاز الدروس، وأرباح دوراتك اليومية والشهرية من مكان واحد.
            </p>
          </div>

          {/* Feature 6 */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 space-y-4 shadow-sm hover:shadow-xl hover:border-amber-500/40 transition-all hover:scale-[1.02] group">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center text-2xl font-bold group-hover:bg-amber-600 group-hover:text-white transition-colors">
              🛡️
            </div>
            <h3 className="text-2xl font-black text-slate-900">حماية عالية وأداء سحابي</h3>
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              بنية سحابية مشفرة عالية الاعتمادية تضمن وصول طلابك للمحتوى بسرعة ودون أي انقطاع على مدار الساعة.
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section id="how-it-works" className="py-20 px-6 bg-slate-100/70 border-y border-slate-200/80">
        <div className="max-w-6xl mx-auto space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-3xl md:text-5xl font-black text-slate-900">كيف تبدأ أكاديميتك في 3 خطوات؟ 🚀</h2>
            <p className="text-slate-600 text-base font-medium">خطوات بسيطة تتيح لك إطلاق منصتك التعليمية فوراً.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm text-center space-y-4 relative">
              <span className="text-6xl font-black text-emerald-500/15 absolute top-4 end-6 font-mono">01</span>
              <h3 className="text-xl font-bold text-slate-900 relative z-10">سجل حسابك بالنطاق المطلوب</h3>
              <p className="text-slate-600 text-xs leading-relaxed font-medium relative z-10">
                اختر اسم أكاديميتك والنطاق الفرعي الخاص بك وادخل بريدك الإلكتروني كمعلم.
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm text-center space-y-4 relative">
              <span className="text-6xl font-black text-teal-500/15 absolute top-4 end-6 font-mono">02</span>
              <h3 className="text-xl font-bold text-slate-900 relative z-10">ارفع دوراتك والدروس</h3>
              <p className="text-slate-600 text-xs leading-relaxed font-medium relative z-10">
                أنشئ دوراتك التدريبية، أضف الدروس والمواضيع وحدد أسعار الاشتراك لكل دورة.
              </p>
            </div>

            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm text-center space-y-4 relative">
              <span className="text-6xl font-black text-indigo-500/15 absolute top-4 end-6 font-mono">03</span>
              <h3 className="text-xl font-bold text-slate-900 relative z-10">شارك رابط أكاديميتك مع الطلاب</h3>
              <p className="text-slate-600 text-xs leading-relaxed font-medium relative z-10">
                انشر رابط موقعك وابدأ في استقبال تحويلات الطلاب وتفعيل اشتراكاتهم فوراً!
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING SECTION */}
      <section id="pricing" className="py-24 px-6 max-w-7xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <h2 className="text-3xl md:text-5xl font-black text-slate-900">خطط وأسعار تناسب الجميع 🏷️</h2>
          <p className="text-slate-600 text-base font-medium">اختر الباقة المناسبة لحجم أكاديميتك وابدأ النمو اليوم.</p>

          {/* Toggle Monthly/Yearly */}
          <div className="pt-6 flex items-center justify-center gap-4">
            <span className={`text-sm font-bold ${billingCycle === "monthly" ? "text-slate-900" : "text-slate-500"}`}>شهري</span>
            <button
              onClick={() => setBillingCycle(prev => prev === "monthly" ? "yearly" : "monthly")}
              className="w-16 h-9 rounded-full bg-slate-200 border border-slate-300 p-1 flex items-center transition-all"
            >
              <div className={`w-7 h-7 rounded-full bg-emerald-600 transition-transform ${billingCycle === "yearly" ? "translate-x-[-28px]" : ""}`}></div>
            </button>
            <span className={`text-sm font-bold ${billingCycle === "yearly" ? "text-slate-900" : "text-slate-500"}`}>
              سنوي <span className="text-xs text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">(خصم 20%)</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* FREE PLAN */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 shadow-sm">
            <div className="space-y-6">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">الباقة البداية</span>
              <div>
                <span className="text-5xl font-black text-slate-900">0</span>
                <span className="text-slate-500 font-bold text-sm"> ج.م / شهرياً</span>
              </div>
              <p className="text-xs text-slate-600 font-medium">مثالية للمعلمين الجدد لتجربة المنصة واستكشاف جميع الخصائص.</p>

              <ul className="space-y-3 text-xs text-slate-700 font-bold">
                <li className="flex items-center gap-2">✓ نطاق فرعي خاص بأكاديميتك</li>
                <li className="flex items-center gap-2">✓ إنشاء حتى 3 دورات تدريبية</li>
                <li className="flex items-center gap-2">✓ دعم حتى 50 طالب نشط</li>
                <li className="flex items-center gap-2">✓ استقبال فودافون كاش وإنستا باي</li>
              </ul>
            </div>

            <Link
              href="/register?plan=FREE"
              className="w-full py-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl font-bold text-xs text-center border border-slate-200 transition-colors"
            >
              ابدأ مجاناً
            </Link>
          </div>

          {/* PRO PLAN (Featured) */}
          <div className="bg-gradient-to-b from-emerald-50/80 via-white to-white border-2 border-emerald-500 rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 relative shadow-2xl shadow-emerald-500/10 scale-[1.03]">
            <span className="absolute -top-4 right-8 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] font-black uppercase tracking-wider px-4 py-1.5 rounded-full shadow-md">
              الأكثر شعبية ⚡
            </span>

            <div className="space-y-6">
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-widest">الباقة الاحترافية PRO</span>
              <div>
                <span className="text-5xl font-black text-slate-900 font-sans">{billingCycle === "monthly" ? "299" : "2,990"}</span>
                <span className="text-slate-500 font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-slate-600 font-medium">الخيار الأمثل للمعلمين والمراكز التعليمية للتوسع والنمو الفعلي.</p>

              <ul className="space-y-3 text-xs text-slate-800 font-bold">
                <li className="flex items-center gap-2 text-emerald-700">✓ عدد دورات ودروس غير محدود</li>
                <li className="flex items-center gap-2 text-emerald-700">✓ طلاب غير محدودين</li>
                <li className="flex items-center gap-2">✓ 0% عمولة على المبيعات</li>
                <li className="flex items-center gap-2">✓ تقارير مالية وتحليلات حية</li>
                <li className="flex items-center gap-2">✓ حماية فائقة ضد القرصنة والتسريب</li>
                <li className="flex items-center gap-2">✓ دعم فني أولوية 24/7</li>
              </ul>
            </div>

            <Link
              href="/register?plan=PRO"
              className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xs text-center shadow-lg shadow-emerald-600/20 transition-all"
            >
              احصل على الباقة الاحترافية
            </Link>
          </div>

          {/* ENTERPRISE PLAN */}
          <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 flex flex-col justify-between space-y-8 shadow-sm">
            <div className="space-y-6">
              <span className="text-xs font-bold text-purple-700 uppercase tracking-widest">باقة المؤسسات ENTERPRISE</span>
              <div>
                <span className="text-5xl font-black text-slate-900 font-sans">{billingCycle === "monthly" ? "799" : "7,990"}</span>
                <span className="text-slate-500 font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-slate-600 font-medium">للمعاهد والجامعات الرقمية التي تحتاج نطاق خاص مخصص وسيرفرات منفصلة.</p>

              <ul className="space-y-3 text-xs text-slate-700 font-bold">
                <li className="flex items-center gap-2">✓ جميع مميزات الباقة الاحترافية</li>
                <li className="flex items-center gap-2">✓ نطاق خاص كامل (Custom Domain)</li>
                <li className="flex items-center gap-2">✓ سيرفرات مخصصة فائقة السرعة</li>
                <li className="flex items-center gap-2">✓ مدير حساب خاص 24/7</li>
                <li className="flex items-center gap-2">✓ تخصيص كامل للهوية والألوان</li>
              </ul>
            </div>

            <Link
              href="/register?plan=ENTERPRISE"
              className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black text-xs text-center transition-colors shadow-sm"
            >
              اشترك في باقة المؤسسات
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-slate-500 text-xs font-medium">
          <div className="flex items-center gap-3">
            <div className="relative w-7 h-7 rounded-lg overflow-hidden border border-slate-200 shadow-sm">
              <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
            </div>
            <span className="text-slate-800 font-bold text-sm">منصة رِواق التعليمية (Riwaq SaaS)</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-600">جميع الأنظمة والسيرفرات تعمل بكفاءة 100% 🟢</span>
          </div>

          <p>© {new Date().getFullYear()} منصة رِواق التعليمية. جميع الحقوق محفوظة.</p>
        </div>
      </footer>
    </div>
  );
}
