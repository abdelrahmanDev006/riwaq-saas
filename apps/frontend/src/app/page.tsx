"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SaaSLandingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/30 selection:text-primary-900 dark:selection:text-primary-100 overflow-x-hidden relative">
      {/* Dynamic Mesh Background */}
      <div className="absolute inset-0 z-0 bg-mesh opacity-40 dark:opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(at 0% 0%, rgba(var(--color-primary-500-rgb), 0.15) 0px, transparent 50%), radial-gradient(at 100% 0%, rgba(var(--color-secondary-500-rgb), 0.15) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(var(--color-accent-500-rgb), 0.15) 0px, transparent 50%)' }}></div>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-primary-500/20 via-secondary-500/10 to-transparent blur-[120px] pointer-events-none"></div>

      {/* Floating Glass Navigation Bar */}
      <div className="fixed top-4 left-0 right-0 z-50 max-w-5xl mx-auto px-4 sm:px-6 pointer-events-auto">
        <nav className="w-full bg-surface/95 backdrop-blur-xl border border-border-ui rounded-full px-6 py-3.5 flex justify-between items-center shadow-xl shadow-primary-500/5 animate-in fade-in slide-in-from-top-4 duration-700">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3.5 group">
            <div className="relative w-10 h-10 rounded-2xl overflow-hidden border border-border-ui/80 group-hover:border-primary-500 transition-all shadow-md group-hover:scale-105">
              <Image src="/logo.jpg" alt="منصة رِواق التعليمية" fill className="object-cover" />
            </div>
            <span className="text-lg md:text-xl font-black text-foreground tracking-tight group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors leading-tight">
              منصة رِواق التعليمية
            </span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center gap-1.5 bg-surface-hover p-1.5 rounded-full border border-border-ui text-sm font-black text-foreground shadow-inner">
            <a href="#features" className="px-5 py-2 rounded-full hover:bg-surface hover:text-primary-600 dark:hover:text-primary-400 transition-all">المميزات</a>
            <a href="#how-it-works" className="px-5 py-2 rounded-full hover:bg-surface hover:text-primary-600 dark:hover:text-primary-400 transition-all">كيف تعمل</a>
            <a href="#pricing" className="px-5 py-2 rounded-full hover:bg-surface hover:text-primary-600 dark:hover:text-primary-400 transition-all">الباقات</a>
          </div>

          {/* Auth Actions */}
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="px-5 py-2.5 text-sm font-black text-foreground hover:bg-surface-hover rounded-full transition-all border border-transparent hover:border-border-ui"
            >
              دخول
            </Link>
            <Link
              href="/register"
              className="px-6 py-2.5 text-sm font-black text-white gradient-primary hover:gradient-primary-hover rounded-full shadow-lg shadow-primary-500/25 hover:scale-105 active:scale-95 transition-all"
            >
              أنشئ أكاديميتك
            </Link>
          </div>
        </nav>
      </div>

      {/* HERO SECTION */}
      <section className="relative pt-32 pb-24 md:pt-48 md:pb-32 px-6 z-10">
        <div className="max-w-5xl mx-auto text-center space-y-8">
          {/* Glowing Badge */}
          <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full glass-card border border-primary-500/20 shadow-lg shadow-primary-500/10 animate-float-slow mx-auto">
            <span className="w-2 h-2 rounded-full bg-primary-500 animate-ping"></span>
            <span className="text-xs md:text-sm font-bold text-primary-700 dark:text-primary-300">
              الجيل الجديد لتعليم الدورات والمنصات الرقمية ⚡
            </span>
          </div>

          {/* Headline */}
          <h1 className="text-5xl md:text-7xl xl:text-8xl font-black text-foreground leading-[1.15] tracking-tight animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100 fill-mode-both">
            أنشئ أكاديميتك التعليمية <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-primary-600 via-secondary-500 to-accent-500 bg-clip-text text-transparent drop-shadow-sm">
              المستقلة في ثوانٍ
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-2xl text-muted font-medium max-w-2xl mx-auto leading-relaxed animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200 fill-mode-both">
            نظام تعليمي سحابي متكامل بنطاقك الخاص، يدعم الدفع المباشر وحماية صارمة للمحتوى لضمان نمو أرباحك.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300 fill-mode-both">
            <Link
              href="/register"
              className="w-full sm:w-auto px-10 py-5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-lg shadow-2xl shadow-primary-600/25 hover:scale-105 transition-all flex items-center justify-center gap-3 animate-glow"
            >
              <span>ابدأ تجربتك المجانية</span>
              <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
            </Link>
            <a
              href="#pricing"
              className="w-full sm:w-auto px-8 py-5 glass-card text-foreground rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2"
            >
              استعرض الباقات 🏷️
            </a>
          </div>

          {/* 3D Glass Mockup Showcase */}
          <div className="pt-20 relative max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-500 fill-mode-both">
            <div className="relative rounded-[3rem] p-4 glass-panel border border-border-ui/50 shadow-2xl overflow-hidden group transform perspective-1000 hover:rotate-x-2 transition-transform duration-700">
              <div className="absolute inset-0 bg-gradient-to-tr from-primary-500/5 via-transparent to-secondary-500/5 pointer-events-none"></div>
              
              <div className="bg-surface/90 backdrop-blur-3xl rounded-[2.5rem] p-6 md:p-10 space-y-8 text-start border border-border-ui/30 shadow-inner relative z-10">
                {/* Mockup Header Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border-ui/50">
                  <div className="flex items-center gap-3">
                    <div className="flex gap-2">
                      <span className="w-3.5 h-3.5 rounded-full bg-danger-400 shadow-sm shadow-danger-400/20"></span>
                      <span className="w-3.5 h-3.5 rounded-full bg-warning-400 shadow-sm shadow-warning-400/20"></span>
                      <span className="w-3.5 h-3.5 rounded-full bg-success-400 shadow-sm shadow-success-400/20"></span>
                    </div>
                    <span className="text-xs font-mono text-muted bg-surface-hover px-4 py-1.5 rounded-full border border-border-ui" dir="ltr">
                      https://abdo.riwaq.com/dashboard
                    </span>
                  </div>
                  <span className="px-4 py-1.5 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 text-xs font-bold rounded-full shadow-sm">
                    لوحة تحكم المعلم المباشرة 🔴
                  </span>
                </div>

                {/* Bento Mockup Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="glass-card p-6 rounded-3xl relative overflow-hidden group-hover:border-primary-400/50">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
                    <p className="text-xs font-bold text-muted relative z-10">مبيعات اليوم</p>
                    <p className="text-3xl font-black text-foreground mt-2 relative z-10">4,850 <span className="text-sm text-muted">ج.م</span></p>
                    <div className="mt-3 inline-flex items-center gap-1 text-[11px] text-success-600 bg-success-50 dark:bg-success-500/10 px-2 py-1 rounded-md font-bold relative z-10 border border-success-200 dark:border-success-500/20">
                      <span>↑ 24%</span>
                    </div>
                  </div>
                  <div className="glass-card p-6 rounded-3xl relative overflow-hidden group-hover:border-secondary-400/50">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-secondary-500/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
                    <p className="text-xs font-bold text-muted relative z-10">الطلاب المشتركين</p>
                    <p className="text-3xl font-black text-foreground mt-2 relative z-10">1,240 <span className="text-sm text-muted">طالب</span></p>
                    <div className="mt-3 inline-flex items-center gap-1 text-[11px] text-primary-600 bg-primary-50 dark:bg-primary-500/10 px-2 py-1 rounded-md font-bold relative z-10 border border-primary-200 dark:border-primary-500/20">
                      <span>18 طالب جديد اليوم</span>
                    </div>
                  </div>
                  <div className="glass-card p-6 rounded-3xl relative overflow-hidden group-hover:border-accent-400/50">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-accent-500/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
                    <p className="text-xs font-bold text-muted relative z-10">إجمالي الدورات</p>
                    <p className="text-3xl font-black text-foreground mt-2 relative z-10">8 <span className="text-sm text-muted">دورات نشطة</span></p>
                    <div className="mt-3 inline-flex items-center gap-1 text-[11px] text-accent-600 bg-accent-50 dark:bg-accent-500/10 px-2 py-1 rounded-md font-bold relative z-10 border border-accent-200 dark:border-accent-500/20">
                      <span>تقييم ممتاز 4.9 ★</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* GLASS BENTO FEATURES SECTION */}
      <section id="features" className="py-24 px-6 max-w-6xl mx-auto space-y-16 scroll-mt-32 relative z-10">
        <div className="text-center space-y-4">
          <h2 className="text-3xl md:text-5xl font-black text-foreground tracking-tight text-balance">
            كل ما تحتاجه في <span className="bg-gradient-to-r from-primary-600 to-secondary-500 bg-clip-text text-transparent">نظام واحد متكامل</span> 💎
          </h2>
          <p className="text-muted text-base md:text-lg max-w-2xl mx-auto font-medium">
            تخلّص من تعقيدات ووردبريس والمنصات القديمة. رِواق يقدم لك تجربة سحابية حديثة بأسلوب Apple-esque.
          </p>
        </div>

        <div className="bento-grid">
          {/* Feature 1 - Large Bento */}
          <div className="glass-card p-8 rounded-[2.5rem] space-y-4 md:col-span-2 relative overflow-hidden group">
            <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-primary-500/20 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
            <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-500/10 border border-primary-200 dark:border-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center text-2xl font-bold">
              🌐
            </div>
            <h3 className="text-2xl font-black text-foreground relative z-10">نطاق فرعي خاص واستقلالية</h3>
            <p className="text-muted text-sm leading-relaxed font-medium max-w-md relative z-10">
              احصل على نطاق فرعي خاص باسم أكاديميتك (e.g. `yourname.riwaq.com`) مع عزل تام لبياناتك ودوراتك عن الآخرين وهوية بصرية منفصلة.
            </p>
          </div>

          {/* Feature 2 - Small Bento */}
          <div className="glass-card p-8 rounded-[2.5rem] space-y-4 relative overflow-hidden group">
            <div className="absolute -top-10 -left-10 w-40 h-40 bg-secondary-500/20 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
            <div className="w-14 h-14 rounded-2xl bg-secondary-50 dark:bg-secondary-500/10 border border-secondary-200 dark:border-secondary-500/20 text-secondary-600 dark:text-secondary-400 flex items-center justify-center text-2xl font-bold">
              💳
            </div>
            <h3 className="text-xl font-black text-foreground relative z-10">دفع مباشر وبدون عمولات</h3>
            <p className="text-muted text-sm leading-relaxed font-medium relative z-10">
              استقبل اشتراكات الطلاب عبر فودافون كاش وإنستا باي مع نظام مراجعة فوري بنقرة واحدة.
            </p>
          </div>

          {/* Feature 3 - Small Bento */}
          <div className="glass-card p-8 rounded-[2.5rem] space-y-4 relative overflow-hidden group">
            <div className="w-14 h-14 rounded-2xl bg-accent-50 dark:bg-accent-500/10 border border-accent-200 dark:border-accent-500/20 text-accent-600 dark:text-accent-400 flex items-center justify-center text-2xl font-bold">
              🛡️
            </div>
            <h3 className="text-xl font-black text-foreground relative z-10">حماية سحابية صارمة</h3>
            <p className="text-muted text-sm leading-relaxed font-medium relative z-10">
              منع مشاركة الحسابات وحماية فائقة للفيديوهات لضمان بقاء محتواك حصرياً للطلاب المشتركين فقط.
            </p>
          </div>

          {/* Feature 4 - Large Bento */}
          <div className="glass-card p-8 rounded-[2.5rem] space-y-4 md:col-span-2 relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface to-surface opacity-50 z-0"></div>
            <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center text-2xl font-bold relative z-10">
              🎬
            </div>
            <h3 className="text-2xl font-black text-foreground relative z-10">منشئ مناهج احترافي</h3>
            <p className="text-muted text-sm leading-relaxed font-medium max-w-md relative z-10">
              نظام بناء دورات متقدم يتيح لك تنظيم المنهج في وحدات ودروس، وإدارة المشغلات بطريقة سلسة تدعم الفيديوهات والمرفقات.
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS (Minimal Timeline) */}
      <section id="how-it-works" className="py-24 px-6 relative z-10">
        <div className="max-w-4xl mx-auto space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-3xl md:text-5xl font-black text-foreground">ثلاث خطوات فقط 🚀</h2>
            <p className="text-muted text-base font-medium">أطلق منصتك في أقل من دقيقة دون كتابة سطر كود واحد.</p>
          </div>

          <div className="flex flex-col gap-6 relative">
            {/* Timeline Line */}
            <div className="absolute top-0 bottom-0 right-[2.25rem] w-0.5 bg-gradient-to-b from-primary-500 via-secondary-500 to-transparent opacity-30 hidden md:block"></div>
            
            <div className="glass-card p-6 md:p-8 rounded-[2.5rem] flex flex-col md:flex-row items-center md:items-start gap-6 relative z-10 hover:border-primary-400/50">
              <div className="w-16 h-16 rounded-full gradient-primary text-white text-2xl font-black flex items-center justify-center shrink-0 shadow-lg shadow-primary-500/30">
                1
              </div>
              <div className="text-center md:text-start space-y-2 pt-2">
                <h3 className="text-xl md:text-2xl font-black text-foreground">سجل حسابك بالنطاق المطلوب</h3>
                <p className="text-muted text-sm leading-relaxed font-medium">اختر اسم أكاديميتك والنطاق الفرعي الخاص بك وادخل بياناتك.</p>
              </div>
            </div>

            <div className="glass-card p-6 md:p-8 rounded-[2.5rem] flex flex-col md:flex-row items-center md:items-start gap-6 relative z-10 hover:border-secondary-400/50">
              <div className="w-16 h-16 rounded-full bg-secondary-600 text-white text-2xl font-black flex items-center justify-center shrink-0 shadow-lg shadow-secondary-500/30">
                2
              </div>
              <div className="text-center md:text-start space-y-2 pt-2">
                <h3 className="text-xl md:text-2xl font-black text-foreground">ارفع دوراتك والدروس</h3>
                <p className="text-muted text-sm leading-relaxed font-medium">قم ببناء أول كورس لك، وحدد السعر، وارفع محتوى الفيديو.</p>
              </div>
            </div>

            <div className="glass-card p-6 md:p-8 rounded-[2.5rem] flex flex-col md:flex-row items-center md:items-start gap-6 relative z-10 hover:border-accent-400/50">
              <div className="w-16 h-16 rounded-full bg-accent-600 text-white text-2xl font-black flex items-center justify-center shrink-0 shadow-lg shadow-accent-500/30">
                3
              </div>
              <div className="text-center md:text-start space-y-2 pt-2">
                <h3 className="text-xl md:text-2xl font-black text-foreground">انشر الأكاديمية واستقبل الطلاب</h3>
                <p className="text-muted text-sm leading-relaxed font-medium">شارك رابط موقعك مع طلابك، واستقبل الاشتراكات فوراً.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODERN PRICING */}
      <section id="pricing" className="py-24 px-6 max-w-7xl mx-auto space-y-16 relative z-10">
        <div className="text-center space-y-6">
          <span className="px-4 py-1.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 text-xs font-black">
            خطط وأسعار شفافة 🏷️
          </span>
          <h2 className="text-3xl md:text-5xl font-black text-foreground text-balance">استثمر في نمو أكاديميتك</h2>
          
          {/* Minimal Toggle */}
          <div className="inline-flex items-center gap-4 glass-panel px-6 py-3 rounded-full">
            <span className={`text-sm font-bold transition-colors ${billingCycle === "monthly" ? "text-foreground" : "text-muted"}`}>شهري</span>
            <button
              onClick={() => setBillingCycle(prev => prev === "monthly" ? "yearly" : "monthly")}
              className="w-14 h-8 rounded-full bg-surface border border-border-ui p-1 flex items-center transition-all shadow-inner cursor-pointer"
            >
              <div className={`w-6 h-6 rounded-full gradient-primary transition-transform shadow-sm ${billingCycle === "yearly" ? "translate-x-[-24px]" : ""}`}></div>
            </button>
            <span className={`text-sm font-bold transition-colors flex items-center gap-2 ${billingCycle === "yearly" ? "text-foreground" : "text-muted"}`}>
              سنوي <span className="text-[10px] text-white bg-primary-600 px-2 py-0.5 rounded-full font-black animate-pulse">وفر شهرين 🎁</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {/* FREE TRIAL PLAN */}
          <div className="glass-card p-7 rounded-[2.5rem] flex flex-col justify-between space-y-8 border border-border-ui shadow-sm hover:shadow-xl transition-all">
            <div className="space-y-6">
              <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">تجربة مجانية 🎁</span>
              <div>
                <span className="text-5xl font-black text-foreground">0</span>
                <span className="text-muted font-bold text-sm"> ج.م / 7 أيام تجريبية</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                تجربة مجانية لمدة 7 أيام لاختبار وإطلاق أكاديميتك قبل الترقية.
              </p>
              <ul className="space-y-3 text-xs text-foreground font-medium pt-3 border-t border-border-ui/50">
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> تجربة مجانية لمدة 7 أيام</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> نطاق فرعي خاص بالأكاديمية</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> إنشاء كورس واحد (1 كورس)</li>
              </ul>
            </div>
            <Link href="/register?plan=FREE" className="w-full py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-xs text-center transition-all shadow-sm">
              ابدأ التجربة المجانية
            </Link>
          </div>

          {/* BASIC PLAN */}
          <div className="glass-card p-7 rounded-[2.5rem] flex flex-col justify-between space-y-8 border border-border-ui shadow-sm hover:shadow-xl transition-all">
            <div className="space-y-6">
              <span className="text-xs font-bold text-primary-600 dark:text-primary-400 uppercase tracking-widest">الباقة الأساسية</span>
              <div>
                <span className="text-5xl font-black text-foreground font-sans">{billingCycle === "monthly" ? "499" : "4,990"}</span>
                <span className="text-muted font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                انطلاقة ممتازة لإنشاء كورسات متعددة واختبارات للطلاب.
              </p>
              <ul className="space-y-3 text-xs text-foreground font-bold pt-3 border-t border-border-ui/50">
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> حتى 5 كورسات تعليمية</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> حتى 500 طالب نشط</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> كروت وكوبونات الخصم</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> كويزات واختبارات تفاعلية</li>
              </ul>
            </div>
            <Link href="/register?plan=BASIC" className="w-full py-3.5 bg-surface-hover hover:bg-border-ui text-foreground rounded-2xl font-bold text-xs text-center border border-border-ui transition-all shadow-sm">
              اشترك في الأساسية ⚡
            </Link>
          </div>

          {/* PRO PLAN (Glowing Focus) */}
          <div className="glass-panel p-7 rounded-[2.5rem] border-2 border-primary-500 flex flex-col justify-between space-y-8 relative shadow-2xl shadow-primary-500/20 lg:-translate-y-2 transform lg:scale-105 z-20 bg-gradient-to-b from-primary-500/5 to-transparent">
            <span className="absolute -top-4 right-6 gradient-primary text-white text-[11px] font-black uppercase tracking-wider px-4 py-1.5 rounded-full shadow-lg">
              الأكثر شعبية ⚡
            </span>
            <div className="space-y-6 relative z-10">
              <span className="text-xs font-bold text-primary-600 dark:text-primary-400 uppercase tracking-widest">الباقة الاحترافية PRO</span>
              <div>
                <span className="text-5xl font-black text-foreground font-sans">{billingCycle === "monthly" ? "999" : "9,990"}</span>
                <span className="text-muted font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                الخيار المكتمل للمدرسين والأكاديميات للتوسع السريع.
              </p>
              <ul className="space-y-3 text-xs text-foreground font-bold pt-3 border-t border-border-ui/50">
                <li className="flex items-center gap-2.5 text-primary-600 dark:text-primary-400 font-black"><span className="font-black">✔</span> حتى 25 كورس تعليمي</li>
                <li className="flex items-center gap-2.5 text-primary-600 dark:text-primary-400 font-black"><span className="font-black">✔</span> حتى 3,000 طالب نشط</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> إضافة معلمين مساعدين</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> حماية فائقة ضد القرصنة والتسريب</li>
              </ul>
            </div>
            <Link href="/register?plan=PRO" className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-xs text-center shadow-lg shadow-primary-600/30 transition-all relative z-10 hover:scale-105">
              احصل على الباقة الاحترافية 🚀
            </Link>
          </div>

          {/* ENTERPRISE PLAN */}
          <div className="glass-card p-7 rounded-[2.5rem] flex flex-col justify-between space-y-8 border border-border-ui shadow-sm hover:shadow-xl transition-all">
            <div className="space-y-6">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest">الباقة الشاملة</span>
              <div>
                <span className="text-5xl font-black text-foreground font-sans">{billingCycle === "monthly" ? "2,499" : "24,990"}</span>
                <span className="text-muted font-bold text-sm"> ج.م / {billingCycle === "monthly" ? "شهرياً" : "سنوياً"}</span>
              </div>
              <p className="text-xs text-muted font-medium leading-relaxed">
                للمؤسسات والسناتر الكبرى التي تحتاج سعة غير محدودة ودومين خاص.
              </p>
              <ul className="space-y-3 text-xs text-foreground font-medium pt-3 border-t border-border-ui/50">
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> كورسات ودروس غير محدودة</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> طلاب غير محدودين</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> ربط نطاق خاص كامل (Custom Domain)</li>
                <li className="flex items-center gap-2.5"><span className="text-primary-500 font-black">✔</span> دعم VIP مخصص 24/7</li>
              </ul>
            </div>
            <Link href="/register?plan=ENTERPRISE" className="w-full py-3.5 bg-surface-hover hover:bg-border-ui text-foreground rounded-2xl font-black text-xs text-center border border-border-ui transition-all shadow-sm">
              اشترك في الباقة الشاملة 👑
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border-ui/50 glass-panel py-8 px-6 mt-12 relative z-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-muted text-xs font-medium">
          <div className="flex items-center gap-3">
            <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-border-ui shadow-sm">
              <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
            </div>
            <span className="text-foreground font-black text-sm tracking-tight">منصة رِواق التعليمية</span>
          </div>

          <div className="flex items-center gap-2 glass-card px-4 py-2 rounded-full">
            <span className="w-2 h-2 rounded-full bg-success-500 animate-pulse"></span>
            <span className="text-foreground font-bold">جميع الأنظمة تعمل بكفاءة 🟢</span>
          </div>

          <p>© {new Date().getFullYear()} منصة رِواق التعليمية.</p>
        </div>
      </footer>
    </div>
  );
}
