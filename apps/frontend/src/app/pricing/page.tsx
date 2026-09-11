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
    desc: "ابدأ تجربة منصتك التعليمية بكامل إمكانياتها بدون أي التزام مالي.",
    features: [
      "كورس تعليمي واحد بجميع وحداته ودروسه",
      "حتى 50 طالباً مسجلاً",
      "نطاق فرعي رسمي لأكاديميتك (subdomain)",
      "مشغل فيديو محمي بعلامة مائية باسم ورقم الطالب",
      "استقبال وتأكيد إيصالات التحويل (فودافون كاش وإنستا باي)",
      "كود تعريفي تلقائي لكل طالب (STU-XXXX)",
      "نظام التعليقات والأسئلة المباشرة على الدروس",
    ],
    cta: "ابدأ تجربتك المجانية",
    href: "/register?plan=FREE",
    highlight: false,
  },
  {
    name: "الباقة الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "الانطلاقة المثالية لبناء مكتبة دوراتك وإدارة مبيعاتك وأرباحك.",
    features: [
      "حتى 3 كورسات تعليمية كاملة",
      "حتى 150 طالباً نشط",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "نظام كوبونات خصم ترويجية بنسب وحدود مخصصة",
      "إدارة واعتماد إيصالات الدفع وطلبات الانضمام",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تخصيص كامل لبيانات وهوية الأكاديمية وأرقام التحويل",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
    cta: "اختر الأساسية",
    href: "/register?plan=BASIC",
    highlight: false,
  },
  {
    name: "الباقة الاحترافية (PRO)",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "الخيار الأكثر شمولاً للأكاديميات المتنامية والمحتوى المكثف والتحليلات.",
    features: [
      "حتى 10 كورسات تعليمية كاملة",
      "حتى 500 طالب نشط",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "إدارة واعتماد إيصالات الدفع وطلبات الانضمام",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
    cta: "احصل على الاحترافية",
    href: "/register?plan=PRO",
    highlight: true,
  },
  {
    name: "باقة ULTRA",
    priceMonthly: "1,500",
    priceYearly: "15,000",
    desc: "كل مميزات المنصة لأكبر الأكاديميات: تحليلات متقدمة ويوتيوب وحدود قصوى.",
    features: [
      "حتى 20 كورساً تعليمياً كاملاً",
      "حتى 1,000 طالب نشط",
      "إحصائيات المشاهدات ودقائق تفاعل الطلاب ونسب الإكمال",
      "تشغيل فيديوهات يوتيوب المحمية بمشغل رِواق الآمن",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
    cta: "احصل على ULTRA",
    href: "/register?plan=ULTRA",
    highlight: false,
    ultra: true,
    badge: "كل المميزات",
  },
  {
    name: "منصة خاصة ومستقلة",
    isCustomService: true,
    desc: "خدمة تطوير وتجهيز منصة ويب وتطبيقات تعليمية متكاملة بسيرفرات خاصة خارج النظام المشترك.",
    features: [
      "سيرفرات وبنية تحتية سحابية مستقلة وخاصة 100%",
      "ربط دومين مخصص كامل خاص بك (www.teacher.com)",
      "كورسات وطلاب ومساحة تخزين غير محدودة",
      "إمكانية تطوير ورفع تطبيقات موبايل (iOS & Android)",
      "ربط بوابات دفع إلكترونية وبنكية مباشرة (Visa, Meeza, Fawry)",
      "لوحة تحكم إدارية خاصة وتعديلات برمجية مخصصة",
      "فريق دعم فني وتطوير مخصص لمشروعك",
    ],
    cta: "تواصل لطلب منصتك الخاصة ",
    href: "https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9",
    highlight: false,
    badge: "خدمة مخصصة",
  },
];

const faqs = [
  {
    q: "ما هي خدمة المنصة والتطبيقات المستقلة؟",
    a: "هي خدمة تطوير برمجية متكاملة نقدمها للمعلمين والمؤسسات الكبرى لبناء منصتهم وتطبيقات الموبايل (iOS & Android) على سيرفرات وبنية تحتية خاصة ومستقلة تماماً عن النظام السحابي المشترك.",
  },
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
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/20 overflow-x-hidden" dir="rtl">
      {/* ===== NAVBAR ===== */}
      <header className="sticky top-0 z-50 border-b border-border-ui bg-surface/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 h-16 md:h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <RiwaqLogo showText size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-bold text-muted">
            <Link href="/#features" className="hover:text-primary-600 transition-colors">المميزات</Link>
            <Link href="/#simulator" className="hover:text-primary-600 transition-colors">حاسبة الأرباح</Link>
            <Link href="/#how-it-works" className="hover:text-primary-600 transition-colors">طريقة العمل</Link>
            <Link href="/pricing" className="text-primary-600 dark:text-primary-400 font-bold">الباقات والأسعار</Link>
            <Link href="/#testimonials" className="hover:text-primary-600 transition-colors">آراء المعلمين</Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="hidden sm:block text-sm font-bold px-3 py-2 hover:text-primary-600 transition-colors">
              تسجيل الدخول
            </Link>
            <Link
              href="/register"
              className="text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 rounded-xl px-5 py-2.5 shadow-sm transition-all"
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
      <section className="relative overflow-hidden pt-16 pb-20 md:pt-24 md:pb-24">
        <div className="max-w-5xl mx-auto px-5 text-center space-y-5">
          <Reveal>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-xs font-bold text-primary-700 dark:text-primary-300">
              <Sparkles className="w-3.5 h-3.5 text-primary-600" />
              <span>باقات وأسعار أكاديمية رِواق التعليمية • Riwaq Academy</span>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <h1 className="text-4xl md:text-5xl font-black leading-tight tracking-tight text-foreground text-balance">
              باقات أسعار أكاديمية رِواق التعليمية
              <span className="block text-primary-600 dark:text-primary-400 py-1">استثمر في نمو أكاديميتك الذكية</span>
            </h1>
          </Reveal>

          <Reveal delay={200}>
            <p className="text-base md:text-lg text-muted max-w-2xl mx-auto font-medium leading-relaxed">
              ابدأ تجربتك المجانية في أكاديمية رِواق (Riwaq Academy) لمدة 7 أيام كاملة، ثم اختر باقتك المفضلة واستقبل 100% من أرباحك مباشرة دون أي عمولات.
            </p>
          </Reveal>

          {/* Billing Switcher */}
          <Reveal delay={300}>
            <div className="pt-4 inline-flex items-center gap-2 rounded-full border border-border-ui bg-surface p-1 shadow-sm">
              <button
                onClick={() => setBillingCycle("monthly")}
                className={`px-5 py-2 rounded-full text-sm font-bold transition-all ${
                  billingCycle === "monthly"
                    ? "bg-primary-600 text-white shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                الدفع الشهري
              </button>
              <button
                onClick={() => setBillingCycle("yearly")}
                className={`px-5 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 ${
                  billingCycle === "yearly"
                    ? "bg-primary-600 text-white shadow-sm"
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 items-stretch">
          {plans.map((plan: any, i) => {
            const isCustom = !!plan.isCustomService;
            const price =
              isCustom
                ? "سعر مخصص"
                : "price" in plan
                ? plan.price
                : billingCycle === "monthly"
                ? plan.priceMonthly
                : plan.priceYearly;

            return (
              <Reveal key={plan.name} delay={i * 70} className="h-full">
                <div
                  className={`relative flex flex-col rounded-2xl p-7 h-full transition-all duration-200 ${
                    plan.highlight
                      ? "bg-secondary-900 text-white shadow-xl border-2 border-primary-500 lg:-translate-y-3"
                      : isCustom
                      ? "border-2 border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 hover:border-amber-500 shadow-md"
                      : plan.ultra
                      ? "border-2 border-warning-500/50 bg-warning-50/40 dark:bg-warning-500/5 hover:border-warning-500 shadow-md"
                      : "border border-border-ui bg-surface hover:border-primary-400"
                  }`}
                >
                  {plan.highlight && (
                    <span className="absolute -top-3.5 right-6 bg-primary-600 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-md">
                      الأكثر طلباً
                    </span>
                  )}

                  {plan.ultra && (
                    <span className="absolute -top-3.5 right-6 bg-warning-500 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-md">
                      {plan.badge || "كل المميزات"}
                    </span>
                  )}

                  {isCustom && (
                    <span className="absolute -top-3.5 right-6 bg-amber-500 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-md">
                      {plan.badge || "خدمة مخصصة"}
                    </span>
                  )}

                  <h3 className="font-black text-lg">{plan.name}</h3>
                  <div className="mt-3.5 mb-1.5 flex items-baseline gap-1.5">
                    <span className={`${isCustom ? "text-2xl" : "text-4xl"} font-black tracking-tight`}>{price}</span>
                    <span className={`text-xs font-bold ${plan.highlight ? "text-white/70" : isCustom ? "text-amber-700 dark:text-amber-300" : plan.ultra ? "text-warning-600 dark:text-warning-400" : "text-muted"}`}>
                      {isCustom ? "حسب المتطلبات" : "price" in plan ? "مجاناً" : "ج.م / " + (billingCycle === "monthly" ? "شهرياً" : "سنوياً")}
                    </span>
                  </div>
                  <p className={`text-xs font-medium mb-6 ${plan.highlight ? "text-white/60" : "text-muted"}`}>{plan.desc}</p>

                  <div className={`h-px mb-6 ${plan.highlight ? "bg-white/10" : "bg-border-ui"}`}></div>

                  <ul className="space-y-3 text-xs font-bold mb-8 flex-1">
                    {plan.features.map((f: string) => (
                      <li key={f} className="flex items-start gap-2.5 leading-relaxed">
                        <span
                          className={`mt-0.5 w-4 h-4 shrink-0 rounded-full flex items-center justify-center ${
                            plan.highlight
                              ? "bg-primary-600 text-white"
                              : isCustom
                              ? "bg-amber-500 text-white"
                              : plan.ultra
                              ? "bg-warning-500 text-white"
                              : "bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300"
                          }`}
                        >
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.href.startsWith("http") ? (
                    <a
                      href={plan.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`block text-center py-3 rounded-xl font-bold text-sm transition-all shadow-sm ${
                        isCustom
                          ? "bg-amber-500 hover:bg-amber-600 text-white"
                          : "bg-surface hover:bg-surface-hover text-foreground"
                      }`}
                    >
                      {plan.cta}
                    </a>
                  ) : (
                    <Link
                      href={plan.href}
                      className={`block text-center py-3 rounded-xl font-bold text-sm transition-all ${
                        plan.highlight
                          ? "bg-primary-600 hover:bg-primary-500 text-white shadow-md"
                          : plan.ultra
                          ? "bg-warning-500 hover:bg-warning-600 text-white shadow-md"
                          : "border border-border-ui bg-surface hover:bg-surface-hover hover:border-primary-400 text-foreground"
                      }`}
                    >
                      {plan.cta}
                    </Link>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ===== FAQS ===== */}
      <section className="py-20 bg-surface border-t border-border-ui">
        <div className="max-w-3xl mx-auto px-5">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-black text-foreground">الأسئلة الشائعة حول الباقات</h2>
          </div>

          <div className="space-y-3">
            {faqs.map((f, i) => (
              <div
                key={f.q}
                className={`rounded-2xl border bg-background overflow-hidden transition-colors ${
                  openFaq === i ? "border-primary-400" : "border-border-ui"
                }`}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between gap-4 px-6 py-4.5 text-start font-black text-sm md:text-base text-foreground"
                >
                  <span>{f.q}</span>
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      openFaq === i ? "bg-primary-600 text-white rotate-180" : "bg-surface-hover text-muted"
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
      <footer className="border-t border-border-ui bg-secondary-950 text-white py-10">
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-white/70">
          <RiwaqLogo showText size="sm" />
          <p>© {new Date().getFullYear()} منصة رِواق التعليمية. جميع الحقوق محفوظة.</p>
        </div>
      </footer>
    </div>
  );
}