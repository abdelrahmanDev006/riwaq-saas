"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import Reveal from "@/components/Reveal";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronDown,
  Clock,
  Globe,
  Layers,
  Menu,
  PlayCircle,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";

const navLinks = [
  { href: "#features", label: "المميزات" },
  { href: "#how-it-works", label: "طريقة العمل" },
  { href: "#pricing", label: "الباقات" },
  { href: "#testimonials", label: "آراء المعلمين" },
  { href: "#faq", label: "الأسئلة الشائعة" },
];

const stats = [
  { value: "+250", label: "أكاديمية نشطة" },
  { value: "+12K", label: "طالب مسجل" },
  { value: "+800", label: "دورة تدريبية" },
  { value: "4.9/5", label: "تقييم المعلمين" },
];

const features = [
  {
    icon: Globe,
    title: "نطاق خاص بأكاديميتك",
    desc: "نطاق فرعي باسم أكاديميتك مع عزل تام للبيانات والدورات والهوية البصرية.",
    color: "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا عمولات",
    desc: "فودافون كاش وإنستا باي مع مراجعة سريعة لتفعيل الاشتراكات بنقرة واحدة.",
    color: "bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400",
  },
  {
    icon: ShieldCheck,
    title: "حماية صارمة للمحتوى",
    desc: "منع مشاركة الحسابات وتأمين الفيديوهات بعلامة مائية ليبقى محتواك حصرياً.",
    color: "bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400",
  },
  {
    icon: Layers,
    title: "منهج منظم باحترافية",
    desc: "نظّم الكورسات في وحدات ودروس مع فيديوهات ومرفقات واختبارات تفاعلية.",
    color: "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
  },
  {
    icon: Users,
    title: "إدارة كاملة للطلاب",
    desc: "قبول الاشتراكات ومتابعة الطلاب وتقارير تفصيلية من لوحة واحدة.",
    color: "bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400",
  },
  {
    icon: PlayCircle,
    title: "مشغل فيديو محمي",
    desc: "تتبع تلقائي لإتمام الدروس وعلامة مائية اسمية داخل المشغل.",
    color: "bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400",
  },
];

const steps = [
  {
    num: "01",
    title: "أنشئ حسابك وأكاديميتك",
    desc: "سجّل خلال دقائق واختر اسم الأكاديمية والنطاق الخاص بها.",
  },
  {
    num: "02",
    title: "ارفع محتواك وحدد أسعارك",
    desc: "ابنِ الكورسات والدروس والاختبارات وأضف أكواد الخصم بسهولة.",
  },
  {
    num: "03",
    title: "انشر واستقبل طلابك",
    desc: "شارك الرابط واستقبل الاشتراكات والمدفوعات واتبع التقارير فوراً.",
  },
];

const plans = [
  {
    name: "التجربة",
    price: "0",
    period: "7 أيام مجانية",
    desc: "لتجربة المنصة قبل أي التزام.",
    features: ["نطاق فرعي خاص", "كورس واحد", "دفع مباشر للطلاب"],
    cta: "ابدأ مجاناً",
    href: "/register?plan=FREE",
    featured: false,
  },
  {
    name: "الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "لبناء مكتبة كورسات متكاملة.",
    features: ["حتى 5 كورسات", "حتى 500 طالب", "كوبونات خصم", "طلبات استرداد"],
    cta: "اشترك الآن",
    href: "/register?plan=BASIC",
    featured: false,
  },
  {
    name: "الاحترافية",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "كل أدوات النمو الاحترافي.",
    features: ["حتى 25 كورس", "حتى 3,000 طالب", "كوبونات + استرداد", "اختبارات تفاعلية", "معلمون مساعدون", "تقارير متقدمة"],
    cta: "احصل على الباقة",
    href: "/register?plan=PRO",
    featured: true,
  },
  {
    name: "المؤسسات",
    priceMonthly: "2,499",
    priceYearly: "24,990",
    desc: "للمراكز والمؤسسات الكبرى.",
    features: ["كورسات وطلاب بلا حدود", "كل مميزات PRO", "ربط نطاق خاص", "دعم VIP 24/7"],
    cta: "تواصل معنا",
    href: "/register?plan=ENTERPRISE",
    featured: false,
  },
];

const testimonials = [
  {
    name: "م. أحمد الشريف",
    role: "مدير أكاديمية التفوق",
    quote: "المنصة غيّرت طريقة إدارة أكاديميتي بالكامل. الدفع المباشر والحماية جعلوا كل شيء أسهل وأأمن.",
    rating: 5,
  },
  {
    name: "أ. سارة محمود",
    role: "معلمة لغة إنجليزية",
    quote: "أنشأت أكاديميتي في يوم واحد. الطلاب يحبون سهولة الوصول للدروس وتجربة المشاهدة.",
    rating: 5,
  },
  {
    name: "د. كريم حسن",
    role: "مقدم كورسات برمجية",
    quote: "مشغل الفيديو المحمي والعلامة المائية أهم ميزة عندي. المحتوى أصبح مضموناً 100%.",
    rating: 5,
  },
];

const faqs = [
  {
    q: "هل أحتاج بطاقة ائتمان للتجربة المجانية؟",
    a: "لا، التجربة المجانية لمدة 7 أيام بدون أي بيانات دفع. يمكنك إنشاء حسابك والبدء مباشرة وتفعيل أي باقة لاحقاً وقتما تشاء.",
  },
  {
    q: "كيف يتعامل الطلاب مع الدفع؟",
    a: "يختار الطالب الكورس ويدفع عبر فودافون كاش أو إنستا باي ثم يرفع إيصال الدفع، وتقوم أنت بالموافقة بنقرة واحدة لتفعيل اشتراكه.",
  },
  {
    q: "هل تعمل المنصة على الهاتف؟",
    a: "نعم، المنصة متجاوبة بالكامل وتعمل بسلاسة على الجوال والتابلت والكمبيوتر مع دعم كامل للغتين العربية والإنجليزية.",
  },
  {
    q: "هل يمكنني الترقية لاحقاً؟",
    a: "يمكنك الترقية في أي وقت من لوحة التحكم مع احتساب المتبقي من باقاتك، وترقية كاملة لبياناتك وكورساتك دون أي فقدان.",
  },
];

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="max-w-2xl mx-auto text-center mb-14">
      <p className="text-sm font-bold text-primary-500 tracking-widest mb-3">{eyebrow}</p>
      <h2 className="text-3xl md:text-4xl font-black tracking-tight text-balance">{title}</h2>
      {subtitle && <p className="mt-4 text-base text-muted font-medium leading-relaxed">{subtitle}</p>}
    </div>
  );
}

export default function SaaSLandingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/30" dir="rtl">
      {/* ===== NAVBAR ===== */}
      <header className="sticky top-0 z-50 border-b border-border-ui bg-background/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-border-ui">
              <Image src="/logo.jpg" alt="منصة رِواق التعليمية" fill className="object-cover" />
            </div>
            <span className="font-black tracking-tight">منصة رِواق التعليمية</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-bold text-muted">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-primary-600 transition-colors">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="hidden sm:block text-sm font-bold hover:text-primary-600 transition-colors">
              دخول
            </Link>
            <Link
              href="/register"
              className="text-sm font-black text-white gradient-primary hover:gradient-primary-hover rounded-lg px-4 py-2 shadow-lg shadow-primary-500/25 hover:scale-[1.02] active:scale-95 transition-all"
            >
              أنشئ أكاديميتك
            </Link>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg border border-border-ui"
              aria-label="القائمة"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <div className="lg:hidden border-t border-border-ui px-6 py-4 bg-surface space-y-3">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-bold text-foreground hover:text-primary-600">
                {l.label}
              </a>
            ))}
            <Link href="/login" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-bold text-muted">
              دخول
            </Link>
          </div>
        )}
      </header>

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_35%,transparent_75%)] pointer-events-none"></div>
        <div className="absolute -top-24 start-1/3 w-[500px] h-[300px] bg-gradient-to-b from-primary-500/15 to-transparent blur-[120px] pointer-events-none"></div>

        <div className="relative max-w-6xl mx-auto px-5 pt-16 pb-20 md:pt-24 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="text-center lg:text-start">
            <Reveal>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary-200 dark:border-primary-500/30 bg-primary-50/60 dark:bg-primary-500/10 text-xs font-bold text-primary-700 dark:text-primary-300">
                <Sparkles className="w-3.5 h-3.5" />
                منصة الدورات السحابية الأسرع نمواً
              </div>
            </Reveal>

            <Reveal delay={100}>
              <h1 className="mt-6 text-4xl md:text-5xl font-black leading-[1.15] tracking-tight text-balance">
                أنشئ أكاديميتك التعليمية
                <span className="block text-gradient-vibrant py-1">المستقلة في ثوانٍ</span>
              </h1>
            </Reveal>

            <Reveal delay={200}>
              <p className="mt-6 text-lg text-muted max-w-xl mx-auto lg:mx-0 font-medium leading-relaxed">
                نظام تعليمي سحابي متكامل بنطاقك الخاص، يدعم الدفع المباشر وحماية صارمة للمحتوى لضمان نمو أرباحك.
              </p>
            </Reveal>

            <Reveal delay={300}>
              <div className="mt-9 flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-4">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-8 py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-xl shadow-primary-600/30 hover:scale-[1.02] active:scale-95 transition-all inline-flex items-center justify-center gap-2.5"
                >
                  ابدأ تجربتك المجانية
                  <ArrowLeft className="w-5 h-5" />
                </Link>
                <a
                  href="#pricing"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl border border-border-ui font-bold text-base hover:border-primary-400 hover:bg-primary-50/50 dark:hover:bg-primary-500/10 transition-all"
                >
                  استعرض الباقات
                </a>
              </div>
            </Reveal>

            <Reveal delay={400}>
              <div className="mt-8 flex items-center justify-center lg:justify-start gap-3">
                <div className="flex -space-x-2">
                  {["م", "س", "ك"].map((c) => (
                    <span key={c} className="w-9 h-9 rounded-full gradient-primary text-white text-xs font-black flex items-center justify-center ring-2 ring-background">
                      {c}
                    </span>
                  ))}
                </div>
                <div className="text-start">
                  <div className="flex items-center gap-1" dir="ltr">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs font-bold text-muted mt-0.5">موثوق من +250 معلم وأكاديمية</p>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Product mockup */}
          <Reveal delay={250} className="hidden lg:block">
            <div className="relative">
              <div className="rounded-2xl border border-border-ui bg-surface shadow-2xl shadow-primary-600/10 overflow-hidden">
                <div className="flex items-center gap-1.5 px-5 py-3.5 border-b border-border-ui bg-surface-hover/50">
                  <span className="w-2.5 h-2.5 rounded-full bg-border-ui"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-border-ui"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-border-ui"></span>
                  <span className="ms-3 text-[10px] font-bold text-muted">academy.riwaq.com</span>
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-black">لوحة تحكم أكاديميتك</p>
                    <span className="text-[10px] font-bold text-success-600 dark:text-success-400 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-full px-2.5 py-0.5">
                      نشطة
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: "الطلاب", value: "128" },
                      { label: "المبيعات", value: "18,4" },
                      { label: "الدورات", value: "6" },
                    ].map((c) => (
                      <div key={c.label} className="rounded-xl border border-border-ui bg-background p-3">
                        <p className="text-[10px] font-bold text-muted">{c.label}</p>
                        <p className="text-lg font-black mt-1">{c.value}K</p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-border-ui bg-background p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[10px] font-bold text-muted">نمو الاشتراكات</p>
                      <p className="text-[10px] font-black text-secondary-600 dark:text-secondary-400 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" /> +32%
                      </p>
                    </div>
                    <div className="h-20 flex items-end gap-1.5">
                      {[35, 55, 45, 70, 60, 85, 95].map((h, i) => (
                        <div
                          key={i}
                          className={`flex-1 rounded-t-md ${i === 6 ? "gradient-primary" : "bg-primary-200/60 dark:bg-primary-500/20"}`}
                          style={{ height: `${h}%` }}
                        ></div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-5 -start-6 rounded-xl border border-border-ui bg-surface px-4 py-3 flex items-center gap-3 shadow-xl">
                <span className="w-9 h-9 rounded-lg bg-success-500/10 text-success-600 flex items-center justify-center">
                  <BadgeCheck className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-xs font-black">دفعة مقبولة</p>
                  <p className="text-[10px] text-muted font-bold">فودافون كاش • قبل دقيقتين</p>
                </div>
              </div>

              <div className="absolute -top-4 -end-4 rounded-xl border border-border-ui bg-surface px-4 py-3 shadow-xl">
                <p className="text-[10px] font-bold text-muted">نمو الطلاب</p>
                <p className="text-lg font-black text-secondary-600 dark:text-secondary-400">+230%</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===== STATS ===== */}
      <section className="border-y border-border-ui bg-surface">
        <div className="max-w-6xl mx-auto px-5 py-10">
          <dl className="grid grid-cols-2 md:grid-cols-4 divide-x divide-x-reverse divide-border-ui">
            {stats.map((s) => (
              <div key={s.label} className="text-center py-2">
                <dd className="text-2xl md:text-3xl font-black text-gradient-vibrant">{s.value}</dd>
                <dt className="mt-1 text-xs font-bold text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section id="features" className="py-20 md:py-28 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="المميزات"
              title="كل ما يحتاجه المعلم في نظام واحد"
              subtitle="لا مزيد من الأدوات المبعثرة. رِواق توحّد الإدارة والدفع والحماية في منصة واحدة أنيقة."
            />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 100} className="h-full">
                <div className="group rounded-2xl border border-border-ui bg-surface p-7 h-full hover:border-primary-400 hover:shadow-lg hover:shadow-primary-500/10 transition-all duration-300">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 ${f.color}`}>
                    <f.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black mb-2 group-hover:text-primary-600 transition-colors">{f.title}</h3>
                  <p className="text-sm text-muted leading-relaxed font-medium">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section id="how-it-works" className="py-20 md:py-28 bg-surface border-y border-border-ui scroll-mt-20">
        <div className="max-w-6xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="طريقة العمل"
              title="ثلاث خطوات فقط لإطلاق منصتك"
              subtitle="أطلق منصتك في أقل من دقيقة، دون كتابة سطر كود واحد."
            />
          </Reveal>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="hidden md:block absolute top-9 start-[16%] end-[16%] h-px bg-gradient-to-l from-transparent via-primary-300/60 to-transparent"></div>
            {steps.map((s, i) => (
              <Reveal key={s.num} delay={i * 150} className="relative text-center">
                <div className="relative z-10 w-18 h-18 mx-auto w-16 h-16 rounded-2xl gradient-primary text-white flex items-center justify-center shadow-lg shadow-primary-600/30 text-xl font-black">
                  {s.num}
                </div>
                <h3 className="mt-6 text-lg font-black">{s.title}</h3>
                <p className="mt-2.5 text-sm text-muted leading-relaxed font-medium max-w-xs mx-auto">{s.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PRICING ===== */}
      <section id="pricing" className="py-20 md:py-28 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-5">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-sm font-bold text-primary-500 tracking-widest mb-3">الباقات</p>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight">اختر الباقة المناسبة لنموك</h2>
              <p className="mt-4 text-base text-muted font-medium leading-relaxed">
                ابدأ مجاناً وبدون بطاقة ائتمان، ورقِّ عندما تنمو أكاديميتك.
              </p>

              <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-border-ui bg-surface p-1.5">
                <button
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-5 py-2 rounded-full text-sm font-bold transition-all ${billingCycle === "monthly" ? "gradient-primary text-white shadow-md shadow-primary-500/30" : "text-muted hover:text-foreground"}`}
                >
                  شهري
                </button>
                <button
                  onClick={() => setBillingCycle("yearly")}
                  className={`px-5 py-2 rounded-full text-sm font-bold transition-all ${billingCycle === "yearly" ? "gradient-primary text-white shadow-md shadow-primary-500/30" : "text-muted hover:text-foreground"}`}
                >
                  سنوي <span className="text-[10px] opacity-90">وفر شهرين</span>
                </button>
              </div>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {plans.map((plan, i) => {
              const price =
                "price" in plan
                  ? plan.price
                  : billingCycle === "monthly"
                    ? plan.priceMonthly
                    : plan.priceYearly;

              return (
                <Reveal key={plan.name} delay={i * 100} className="h-full">
                  <div
                    className={`relative flex flex-col rounded-2xl p-7 h-full transition-all duration-300 ${
                      plan.featured
                        ? "bg-foreground text-background dark:bg-primary-950 dark:text-white shadow-xl shadow-primary-600/20 border-2 border-primary-400/50 lg:-translate-y-3"
                        : "border border-border-ui bg-surface hover:border-primary-400"
                    }`}
                  >
                    {plan.featured && (
                      <span className="absolute -top-3.5 right-6 gradient-primary text-white text-[11px] font-black px-4 py-1.5 rounded-full shadow-lg shadow-primary-600/40">
                        الأكثر شيوعاً
                      </span>
                    )}

                    <h3 className="font-black text-lg">{plan.name}</h3>
                    <div className="mt-4 mb-1.5">
                      <span className="text-4xl font-black">{price}</span>
                      <span className={`text-sm font-bold ms-1.5 ${plan.featured ? "text-white/70" : "text-muted"}`}>
                        ج.م / شهرياً
                      </span>
                    </div>
                    <p className={`text-sm font-medium mb-7 ${plan.featured ? "text-white/60" : "text-muted"}`}>{plan.desc}</p>

                    <ul className="space-y-3 text-sm font-bold mb-8 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <span className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${plan.featured ? "gradient-primary text-white" : "bg-primary-100 text-primary-600 dark:bg-primary-500/20 dark:text-primary-300"}`}>
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                          {f}
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={plan.href}
                      className={`block text-center py-3 rounded-xl font-black text-sm transition-all ${
                        plan.featured
                          ? "gradient-primary hover:gradient-primary-hover text-white shadow-lg shadow-primary-600/40 hover:scale-[1.02]"
                          : "border border-border-ui hover:border-primary-400 hover:text-primary-600 transition-colors"
                      }`}
                    >
                      {plan.cta}
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===== TESTIMONIALS ===== */}
      <section id="testimonials" className="py-20 md:py-28 bg-surface border-y border-border-ui scroll-mt-20">
        <div className="max-w-6xl mx-auto px-5">
          <Reveal>
            <SectionHeading eyebrow="آراء المعلمين" title="من يثقون في رِواق" />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 120} className="h-full">
                <div className="rounded-2xl border border-border-ui bg-background p-7 h-full flex flex-col">
                  <div className="flex items-center gap-1 mb-4" dir="ltr">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className={`w-4 h-4 ${s <= t.rating ? "fill-amber-400 text-amber-400" : "fill-border-ui text-border-ui"}`} />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed font-medium flex-1">"{t.quote}"</p>
                  <div className="flex items-center gap-3 mt-6 pt-5 border-t border-border-ui/60">
                    <div className="w-10 h-10 rounded-full gradient-primary text-white font-black text-sm flex items-center justify-center">
                      {t.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-black text-sm">{t.name}</p>
                      <p className="text-xs text-muted font-bold">{t.role}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section id="faq" className="py-20 md:py-28 scroll-mt-20">
        <div className="max-w-3xl mx-auto px-5">
          <Reveal>
            <SectionHeading eyebrow="الأسئلة الشائعة" title="كل ما تريد معرفته" />
          </Reveal>

          <div className="space-y-3">
            {faqs.map((f, i) => (
              <Reveal key={f.q} delay={i * 80}>
                <div className={`rounded-2xl border bg-surface overflow-hidden transition-colors ${openFaq === i ? "border-primary-300" : "border-border-ui"}`}>
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-start"
                  >
                    <span className="font-black text-sm md:text-base">{f.q}</span>
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 ${openFaq === i ? "gradient-primary text-white rotate-180" : "bg-surface-hover text-muted"}`}>
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>
                  <div className={`faq-answer ${openFaq === i ? "open" : ""}`}>
                    <div>
                      <p className="px-6 pb-5 text-sm text-muted leading-relaxed font-medium">{f.a}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="px-5 pb-20 md:pb-28">
        <Reveal>
          <div className="max-w-6xl mx-auto relative overflow-hidden rounded-3xl gradient-vibrant px-8 py-14 md:px-16 md:py-16 text-center text-white shadow-xl shadow-primary-600/25">
            <div className="absolute inset-0 bg-grid opacity-20"></div>
            <div className="relative z-10 max-w-2xl mx-auto">
              <h2 className="text-3xl md:text-4xl font-black leading-tight">جاهز تبدأ رحلة نجاحك التعليمي؟</h2>
              <p className="mt-4 text-base md:text-lg text-white/80 font-medium leading-relaxed">
                انضم إلى رِواق اليوم وابدأ في بناء أكاديميتك المستقلة خلال دقائق. تجربة مجانية بدون بطاقة ائتمان.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-9 py-3.5 bg-white text-primary-700 rounded-xl font-black text-base shadow-xl hover:scale-[1.02] active:scale-95 transition-all"
                >
                  أنشئ أكاديميتك الآن
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl border-2 border-white/40 font-bold text-base hover:bg-white/10 transition-all"
                >
                  تسجيل الدخول
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-border-ui bg-foreground text-background dark:bg-black dark:text-white">
        <div className="max-w-6xl mx-auto px-5 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-white/20">
                <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
              </div>
              <span className="font-black">منصة رِواق التعليمية</span>
            </div>
            <p className="text-sm opacity-70 leading-relaxed font-medium">
              منصة تعليمية سحابية متكاملة تساعد المعلمين على بناء وبيع الدورات التدريبية باحترافية.
            </p>
            <p className="flex items-center gap-2 text-xs font-bold opacity-80">
              <span className="w-2 h-2 rounded-full bg-success-400 animate-pulse"></span>
              جميع الأنظمة تعمل بكفاءة
            </p>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5">المنصة</h4>
            <ul className="space-y-3 text-sm font-medium opacity-75">
              <li><a href="#features" className="hover:opacity-100 transition-opacity">المميزات</a></li>
              <li><a href="#how-it-works" className="hover:opacity-100 transition-opacity">طريقة العمل</a></li>
              <li><Link href="/pricing" className="hover:opacity-100 transition-opacity">الباقات والأسعار</Link></li>
              <li><a href="#faq" className="hover:opacity-100 transition-opacity">الأسئلة الشائعة</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5">الحساب</h4>
            <ul className="space-y-3 text-sm font-medium opacity-75">
              <li><Link href="/login" className="hover:opacity-100 transition-opacity">تسجيل الدخول</Link></li>
              <li><Link href="/register" className="hover:opacity-100 transition-opacity">إنشاء حساب</Link></li>
              <li><Link href="/forgot-password" className="hover:opacity-100 transition-opacity">استعادة كلمة المرور</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5">التواصل</h4>
            <ul className="space-y-3 text-sm font-medium opacity-75">
              <li className="flex items-center gap-2"><Clock className="w-4 h-4" /> دعم فني 24/7</li>
              <li className="flex items-center gap-2"><Star className="w-4 h-4" /> تقييم 4.9/5 من المعلمين</li>
              <li className="flex items-center gap-2"><Wallet className="w-4 h-4" /> دفع آمن ومباشر</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-5 py-5 flex flex-col md:flex-row items-center justify-between gap-3 text-xs font-medium opacity-60">
            <p>© {new Date().getFullYear()} منصة رِواق التعليمية. جميع الحقوق محفوظة.</p>
            <p className="flex items-center gap-1.5">
              صنع بحب في مصر <Rocket className="w-3.5 h-3.5 text-secondary-400" />
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}