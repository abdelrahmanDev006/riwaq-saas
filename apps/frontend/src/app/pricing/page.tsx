"use client";

import { useState } from "react";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import { ThemeToggle } from "@/components/ThemeToggle";
import RiwaqLogo from "@/components/RiwaqLogo";
import {
  Check,
  ChevronDown,
  Menu,
  Sparkles,
  X,
} from "lucide-react";

const plans = [
  {
    name: "التجربة المجانية",
    price: "0",
    period: "7 أيام تجريبية كاملة",
    desc: "جرّب منصتك واختبر كل الأدوات قبل أي التزام مالي.",
    features: ["7 أيام تجربة مجانية", "نطاق فرعي خاص بأكاديميتك", "إنشاء كورس متكامل", "استقبال التحويلات المباشرة", "مشغل فيديو محمي"],
    cta: "ابدأ تجربتك المجانية",
    href: "/register?plan=FREE",
    highlight: false,
  },
  {
    name: "الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "الانطلاقة المثالية للمعلّم لبناء مكتبة دوراته.",
    features: ["حتى 5 كورسات كاملة", "حتى 500 طالب نشط", "كوبونات خصم ترويجية", "إدارة طلبات الاسترداد", "حماية العلامة المائية"],
    cta: "اختر الأساسية",
    href: "/register?plan=BASIC",
    highlight: false,
  },
  {
    name: "الاحترافية (PRO)",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "كل أدوات الاحتراف للنمو السريع والأكاديميات النشطة.",
    features: [
      "حتى 25 كورساً كاملاً",
      "حتى 3,000 طالب نشط",
      "اختبارات تقييم ذكية",
      "معلمون ومساعدون إضافيون",
      "كوبونات غير محدودة",
      "تقارير وتحليلات متقدمة",
      "دعم فني مخصص ذو أولوية",
    ],
    cta: "احصل على الاحترافية",
    href: "/register?plan=PRO",
    highlight: true,
  },
  {
    name: "المؤسسات والسناتر",
    priceMonthly: "2,499",
    priceYearly: "24,990",
    desc: "حل متكامل وشامل للمراكز والمؤسسات الكبرى.",
    features: ["كورسات وطلاب بلا حدود", "كل مميزات باقة PRO", "ربط نطاق مخصص (Custom Domain)", "تخصيص كامل للهوية", "مدير حساب ودعم VIP 24/7"],
    cta: "تواصل مع فريق رِواق",
    href: "/register?plan=ENTERPRISE",
    highlight: false,
  },
];

const faqs = [
  {
    q: "هل أحتاج بطاقة ائتمان للتجربة المجانية؟",
    a: "لا، التجربة المجانية 7 أيام بدون أي بيانات دفع. يمكنك إنشاء حسابك والبدء مباشرة وتفعيل أي باقة لاحقاً وقتما تشاء.",
  },
  {
    q: "هل يمكنني الترقية أو تغيير الباقة لاحقاً؟",
    a: "نعم، يمكنك الترقية في أي وقت من لوحة التحكم مع احتساب المتبقي من الباقة الحالية تلقائياً دون أي انقطاع للخدمة.",
  },
  {
    q: "كيف يستلم المعلم أرباحه ومبيعاته؟",
    a: "الطلاب يحولون مباشرة إلى حسابك في فودافون كاش أو إنستا باي ويرفعون الإيصال، وتقوم أنت بالموافقة بنقرة واحدة لتفعيل الدورة.",
  },
  {
    q: "ماذا يحدث عند انتهاء فترة الاشتراك؟",
    a: "لا يتم حذف أي بيانات أو كورسات. تظل بياناتك ومحتواك في أمان تام حتى تقوم بتجديد الاشتراك.",
  },
];

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/30 overflow-x-hidden" dir="rtl">
      {/* ===== NAVBAR ===== */}
      <header className="sticky top-0 z-50 border-b border-border-ui bg-background/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <RiwaqLogo showText size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-bold text-muted">
            <Link href="/#features" className="hover:text-primary-600 transition-colors">المميزات</Link>
            <Link href="/#simulator" className="hover:text-primary-600 transition-colors">حاسبة الأرباح</Link>
            <Link href="/#how-it-works" className="hover:text-primary-600 transition-colors">طريقة العمل</Link>
            <Link href="/pricing" className="text-primary-600 dark:text-primary-400 font-black">الباقات والأسعار</Link>
            <Link href="/#testimonials" className="hover:text-primary-600 transition-colors">آراء المعلمين</Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="hidden sm:block text-sm font-bold px-4 py-2 hover:text-primary-600 transition-colors">
              تسجيل الدخول
            </Link>
            <Link
              href="/register"
              className="text-sm font-black text-white gradient-primary hover:gradient-primary-hover rounded-xl px-5 py-2.5 shadow-lg shadow-primary-700/25 transition-all"
            >
              أنشئ أكاديميتك
            </Link>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl border border-border-ui bg-surface text-foreground"
              aria-label="القائمة"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden pt-16 pb-20 md:pt-24 md:pb-28">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] pointer-events-none"></div>
        <div className="absolute -top-24 start-1/3 w-[500px] h-[300px] bg-gradient-to-b from-primary-500/15 via-accent-500/10 to-transparent blur-[120px] pointer-events-none"></div>

        <div className="relative max-w-5xl mx-auto px-5 text-center space-y-6">
          <Reveal>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary-500/30 bg-primary-50/80 dark:bg-primary-500/10 text-xs font-black text-primary-800 dark:text-primary-300">
              <Sparkles className="w-3.5 h-3.5 text-accent-500" />
              <span>اشتراكات واضحة بدون عمولات خفية</span>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <h1 className="text-4xl md:text-6xl font-black leading-tight tracking-tight text-foreground text-balance">
              استثمر في نمو أكاديميتك
              <span className="block text-gradient-vibrant py-1">بالباقة التي تناسب تطلعاتك</span>
            </h1>
          </Reveal>

          <Reveal delay={200}>
            <p className="text-base md:text-lg text-muted max-w-2xl mx-auto font-medium leading-relaxed">
              ابدأ مجاناً 7 أيام كاملة، ثم اختر باقتك المفضلة واستقبل 100% من أرباحك مباشرة في محفظتك.
            </p>
          </Reveal>

          {/* Billing Switcher */}
          <Reveal delay={300}>
            <div className="pt-4 inline-flex items-center gap-3 rounded-full border border-border-ui bg-surface p-1.5 shadow-sm">
              <button
                onClick={() => setBillingCycle("monthly")}
                className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all ${
                  billingCycle === "monthly"
                    ? "gradient-primary text-white shadow-md shadow-primary-700/30"
                    : "text-muted hover:text-foreground"
                }`}
              >
                الدفع الشهري
              </button>
              <button
                onClick={() => setBillingCycle("yearly")}
                className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 ${
                  billingCycle === "yearly"
                    ? "gradient-gold text-white shadow-md shadow-accent-600/30"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <span>الدفع السنوي</span>
                <span className="text-[10px] font-black bg-white/20 px-2 py-0.5 rounded-full">وفر شهرين</span>
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===== PLANS GRID ===== */}
      <section className="max-w-7xl mx-auto px-5 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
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
                  className={`relative flex flex-col rounded-3xl p-8 h-full transition-all duration-300 ${
                    plan.highlight
                      ? "bg-surface-hover/80 dark:bg-slate-900 text-foreground shadow-2xl border-2 border-accent-400 shadow-accent-600/15 lg:-translate-y-4"
                      : "border border-border-ui bg-surface hover:border-primary-400"
                  }`}
                >
                  {plan.highlight && (
                    <span className="absolute -top-4 right-8 gradient-gold text-white text-[11px] font-black px-4 py-1.5 rounded-full shadow-lg shadow-accent-600/40 flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3" />
                      الأكثر طلباً
                    </span>
                  )}

                  <h3 className="font-black text-xl">{plan.name}</h3>
                  <div className="mt-4 mb-2 flex items-baseline gap-1.5">
                    <span className="text-4xl md:text-5xl font-black tracking-tight">{price}</span>
                    <span className="text-xs font-bold text-muted">
                      {"price" in plan ? "مجاناً" : "ج.م / " + (billingCycle === "monthly" ? "شهرياً" : "سنوياً")}
                    </span>
                  </div>
                  <p className="text-xs text-muted font-medium mb-6">{plan.desc}</p>

                  <div className="h-px bg-border-ui mb-6"></div>

                  <ul className="space-y-3.5 text-xs font-bold mb-8 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 leading-relaxed">
                        <span
                          className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${
                            plan.highlight
                              ? "gradient-gold text-white"
                              : "bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300"
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={plan.href}
                    className={`block text-center py-3.5 rounded-xl font-black text-sm transition-all ${
                      plan.highlight
                        ? "gradient-gold hover:gradient-gold-hover text-white shadow-lg shadow-accent-600/30 hover:scale-[1.02]"
                        : "border-2 border-border-ui bg-surface hover:border-primary-500 hover:text-primary-600"
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ===== FAQS ===== */}
      <section className="py-20 bg-surface/50 border-t border-border-ui">
        <div className="max-w-3xl mx-auto px-5">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-black text-foreground">الأسئلة الشائعة حول الباقات</h2>
          </div>

          <div className="space-y-3.5">
            {faqs.map((f, i) => (
              <div
                key={f.q}
                className={`rounded-2xl border bg-surface overflow-hidden transition-colors ${
                  openFaq === i ? "border-primary-400 shadow-md" : "border-border-ui"
                }`}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between gap-4 px-6 py-5 text-start font-black text-base text-foreground"
                >
                  <span>{f.q}</span>
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 ${
                      openFaq === i ? "gradient-primary text-white rotate-180" : "bg-surface-hover text-muted"
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </button>
                <div className={`faq-answer ${openFaq === i ? "open" : ""}`}>
                  <div>
                    <p className="px-6 pb-5 text-sm text-muted leading-relaxed font-medium">{f.a}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-border-ui bg-secondary-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-white/70">
          <RiwaqLogo showText size="sm" />
          <p>© {new Date().getFullYear()} منصة رِواق التعليمية. جميع الحقوق محفوظة.</p>
        </div>
      </footer>
    </div>
  );
}