"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Reveal from "@/components/Reveal";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  Check,
  ChevronDown,
  Clock,
  Crown,
  Menu,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
  X,
} from "lucide-react";

const plans = [
  {
    name: "التجربة المجانية",
    price: "0",
    day: "7",
    period: "ج.م — 7 أيام تجريبية",
    desc: "جرّب منصتك واختبر كل الأدوات قبل أي التزام.",
    features: ["7 أيام تجربة كاملة", "نطاق فرعي خاص بأكاديميتك", "إنشاء كورس تعليمي", "استقبال التحويلات المباشرة"],
    cta: "ابدأ تجربتك المجانية",
    href: "/register?plan=FREE",
    highlight: false,
  },
  {
    name: "الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "الانطلاقة المثالية لبناء مكتبة كورسات كاملة.",
    features: ["حتى 5 كورسات تعليمية", "حتى 500 طالب نشط", "كوبونات خصم", "طلبات استرداد"],
    cta: "اختر الأساسية",
    href: "/register?plan=BASIC",
    highlight: false,
  },
  {
    name: "الاحترافية",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "كل أدوات الاحتراف للنمو السريع",
    features: ["حتى 25 كورس تعليمي", "حتى 3,000 طالب نشط", "كوبونات + استرداد", "اختبارات تفاعلية", "معلمون مساعدون", "تقارير متقدمة"],
    cta: "احصل على الاحترافية",
    href: "/register?plan=PRO",
    highlight: true,
  },
  {
    name: "المؤسسات",
    priceMonthly: "2,499",
    priceYearly: "24,990",
    desc: "حل متكامل للمراكز والمؤسسات الكبرى.",
    features: ["كورسات وطلاب بلا حدود", "كل مميزات PRO", "ربط نطاقك الخاص (Custom Domain)", "دعم VIP على مدار 24/7"],
    cta: "تواصل معنا",
    href: "/register?plan=ENTERPRISE",
    highlight: false,
  },
];

const faqs = [
  {
    q: "هل أحتاج بطاقة ائتمان للتجربة المجانية؟",
    a: "لا، التجربة المجانية 7 أيام بدون أي بيانات دفع. يمكنك إنشاء حسابك والبدء مباشرة وتفعيل باقة لاحقاً وقتما تشاء.",
  },
  {
    q: "هل يمكنني الترقية أو تغيير الباقة لاحقاً؟",
    a: "نعم، يمكنك الترقية في أي وقت من لوحة التحكم مع احتساب المتبقي من الباقة الحالية، أو خفض الباقة عند انتهاء الفترة.",
  },
  {
    q: "كيف يتعامل الطلاب مع الدفع؟",
    a: "الطالب يختار الكورس ويدفع عبر فودافون كاش أو إنستا باي ثم يرفع إيصال الدفع، وتقوم أنت بالموافقة بنقرة واحدة لتفعيل اشتراكه.",
  },
  {
    q: "ماذا يحدث عند انتهاء الباقة؟",
    a: "لا يتم حذف أي بيانات. يتم إيقاف الوصول للفواتير الجديدة مؤقتاً (Read-only) حتى يتم التجديد، مع حماية كاملة لمحتواك وطلابك.",
  },
];

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/30 overflow-x-hidden" dir="rtl">
      {/* ===== NAVBAR ===== */}
      <header className="sticky top-0 z-50 border-b border-border-ui bg-background/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-5 h-16 md:h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-primary-300 group-hover:scale-105 transition-transform shadow-sm">
              <Image src="/logo.jpg" alt="منصة رِواق التعليمية" fill className="object-cover" />
            </div>
            <span className="text-lg font-black tracking-tight">منصة رِواق التعليمية</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-bold text-muted">
            <Link href="/" className="relative group py-1.5 hover:text-primary-600 transition-colors">
              الرئيسية
              <span className="absolute bottom-0 start-0 h-0.5 w-0 gradient-primary rounded-full transition-all duration-300 group-hover:w-full"></span>
            </Link>
            <Link href="/#features" className="relative group py-1.5 hover:text-primary-600 transition-colors">
              المميزات
              <span className="absolute bottom-0 start-0 h-0.5 w-0 gradient-primary rounded-full transition-all duration-300 group-hover:w-full"></span>
            </Link>
            <Link href="/#faq" className="relative group py-1.5 hover:text-primary-600 transition-colors">
              الأسئلة الشائعة
              <span className="absolute bottom-0 start-0 h-0.5 w-0 gradient-primary rounded-full transition-all duration-300 group-hover:w-full"></span>
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:block text-sm font-bold text-foreground hover:text-primary-600 transition-colors"
            >
              دخول
            </Link>
            <Link
              href="/register"
              className="text-sm font-black text-white gradient-primary hover:gradient-primary-hover rounded-xl px-4 py-2.5 shadow-lg shadow-primary-500/25 hover:scale-[1.03] active:scale-95 transition-all"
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
            <Link href="/" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-bold text-foreground hover:text-primary-600">الرئيسية</Link>
            <Link href="/#features" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-bold text-foreground hover:text-primary-600">المميزات</Link>
            <Link href="/#faq" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-bold text-foreground hover:text-primary-600">الأسئلة الشائعة</Link>
            <Link href="/login" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-bold text-muted">دخول</Link>
          </div>
        )}
      </header>

      {/* ===== PRICING HEADER ===== */}
      <section className="relative">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_35%,transparent_75%)] pointer-events-none"></div>
        <div className="absolute -top-24 start-1/4 w-[500px] h-[300px] bg-gradient-to-b from-primary-500/15 to-transparent blur-[120px] pointer-events-none"></div>
        <div className="absolute top-40 end-0 w-[400px] h-[280px] bg-gradient-to-b from-secondary-500/10 to-transparent blur-[110px] pointer-events-none"></div>

        <div className="relative max-w-6xl mx-auto px-5 pt-20 pb-16 text-center">
          <Reveal>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary-200 dark:border-primary-500/30 bg-primary-50/60 dark:bg-primary-500/10 text-xs font-bold text-primary-700 dark:text-primary-300">
              <Sparkles className="w-3.5 h-3.5" />
              باقات مرنة تناسب طموحك
            </div>
          </Reveal>

          <Reveal delay={120}>
            <h1 className="mt-6 text-4xl md:text-6xl font-black tracking-tight text-balance">
              اختر الباقة المناسبة
              <span className="block text-gradient-vibrant py-1">لأكاديميتك</span>
            </h1>
          </Reveal>

          <Reveal delay={240}>
            <p className="mt-5 text-base md:text-lg text-muted font-medium max-w-2xl mx-auto leading-relaxed">
              ابدأ مجاناً وبدون أي بطاقة ائتمان، وقم بالترقية عندما تنمو أكاديميتك ويزداد عدد طلابك.
            </p>
          </Reveal>

          <Reveal delay={340}>
            <div className="mt-9 inline-flex items-center gap-3 rounded-full border border-border-ui bg-surface p-1.5">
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
          </Reveal>
        </div>
      </section>

      {/* ===== PLANS GRID ===== */}
      <section className="pb-24 px-5">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {plans.map((plan, i) => {
            const price =
              "price" in plan
                ? plan.price
                : billingCycle === "monthly"
                  ? plan.priceMonthly
                  : plan.priceYearly;

            return (
              <Reveal key={plan.name} delay={i * 120} className="h-full">
                <div
                  className={`relative flex flex-col rounded-3xl p-7 h-full transition-all duration-300 ${
                    plan.highlight
                      ? "bg-foreground text-background dark:bg-primary-950 dark:text-white shadow-2xl shadow-primary-600/30 border-2 border-primary-400/50 hover:shadow-primary-500/40 hover:-translate-y-2 scale-[1.02]"
                      : "glass-card border-border-ui hover:-translate-y-2"
                  }`}
                >
                  {plan.highlight && (
                    <span className="absolute -top-3.5 right-6 gradient-primary text-white text-[11px] font-black px-4 py-1.5 rounded-full shadow-lg shadow-primary-600/40">
                      الأكثر شيوعاً
                    </span>
                  )}

                  <div className="flex items-center justify-between mb-6">
                    <h3 className="font-black text-lg">{plan.name}</h3>
                    {plan.name === "المؤسسات" && <Crown className="w-5 h-5 text-accent-400" />}
                    {plan.name === "التجربة المجانية" && <Sparkles className="w-5 h-5 text-secondary-500 dark:text-secondary-400" />}
                  </div>

                  <div className="mb-1.5">
                    <span className="text-4xl font-black">{price}</span>
                    <span className={`text-sm font-bold ms-1.5 ${plan.highlight ? "text-white/70" : "text-muted"}`}>
                      ج.م / شهرياً
                    </span>
                  </div>
                  <p className={`text-sm font-medium mb-6 ${plan.highlight ? "text-white/60" : "text-muted"}`}>
                    {plan.desc}
                  </p>

                  <ul className="space-y-3 text-sm font-bold mb-8 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <span className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${plan.highlight ? "gradient-primary text-white" : "bg-primary-100 text-primary-600 dark:bg-primary-500/20 dark:text-primary-300"}`}>
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={plan.href}
                    className={`block text-center py-3.5 rounded-xl font-black text-sm transition-all ${
                      plan.highlight
                        ? "gradient-primary hover:gradient-primary-hover text-white shadow-lg shadow-primary-600/40 hover:scale-[1.02]"
                        : "border-2 border-border-ui hover:border-primary-400 hover:text-primary-600 transition-colors"
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </div>
              </Reveal>
            );
          })}
        </div>

        {/* Trust note */}
        <Reveal delay={200}>
          <div className="max-w-3xl mx-auto mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-bold text-muted">
            <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-primary-500" /> بدون عقود ملزمة</span>
            <span className="flex items-center gap-1.5"><Wallet className="w-4 h-4 text-secondary-500" /> إلغاء في أي وقت</span>
            <span className="flex items-center gap-1.5"><Star className="w-4 h-4 fill-amber-400 text-amber-400" /> موثوق من +250 أكاديمية</span>
          </div>
        </Reveal>
      </section>

      {/* ===== FAQ ===== */}
      <section className="pb-24 border-t border-border-ui/60">
        <div className="max-w-3xl mx-auto px-5">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-12 pt-20">
              <p className="text-xs font-black tracking-widest text-primary-500 mb-3">الأسئلة الشائعة</p>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight">كل ما تريد معرفته</h2>
            </div>
          </Reveal>

          <div className="space-y-3">
            {faqs.map((f, i) => (
              <Reveal key={f.q} delay={i * 100}>
                <div className={`glass-card rounded-2xl overflow-hidden transition-colors ${openFaq === i ? "border-primary-300" : ""}`}>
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

      {/* ===== FINAL CTA ===== */}
      <section className="px-5 pb-24">
        <Reveal direction="zoom">
          <div className="max-w-6xl mx-auto relative overflow-hidden rounded-3xl gradient-vibrant px-8 py-16 md:px-16 md:py-20 text-center text-white shadow-2xl shadow-primary-600/30">
            <div className="absolute inset-0 bg-grid opacity-20"></div>
            <div className="absolute -top-24 -right-24 w-72 h-72 bg-white/15 rounded-full blur-3xl animate-float"></div>
            <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-white/10 rounded-full blur-3xl animate-float-slow"></div>

            <div className="relative z-10 max-w-2xl mx-auto">
              <h2 className="text-3xl md:text-5xl font-black leading-tight">
                جاهز تبدأ رحلة نجاحك التعليمي؟
              </h2>
              <p className="mt-5 text-base md:text-lg text-white/80 font-medium leading-relaxed">
                انضم إلى رِواق اليوم، وابدأ في بناء أكاديميتك المستقلة خلال دقائق. تجربة مجانية بدون بطاقة ائتمان.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-9 py-4 bg-white text-primary-700 rounded-xl font-black text-base shadow-xl hover:scale-[1.03] active:scale-95 transition-all"
                >
                  أنشئ أكاديميتك الآن
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto px-8 py-4 rounded-xl border-2 border-white/40 font-bold text-base hover:bg-white/10 transition-all"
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
        <div className="max-w-6xl mx-auto px-5 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-white/20">
                <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
              </div>
              <span className="font-black text-base">منصة رِواق التعليمية</span>
            </div>
            <p className="text-sm opacity-70 leading-relaxed font-medium">
              منصة تعليمية سحابية متكاملة تساعد المعلمين على بناء وبيع الدورات التدريبية باحترافية.
            </p>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5">المنصة</h4>
            <ul className="space-y-3 text-sm font-medium opacity-75">
              <li><Link href="/" className="hover:opacity-100 transition-opacity">الرئيسية</Link></li>
              <li><Link href="/#features" className="hover:opacity-100 transition-opacity">المميزات</Link></li>
              <li><Link href="/pricing" className="hover:opacity-100 transition-opacity">الباقات والأسعار</Link></li>
              <li><Link href="/#faq" className="hover:opacity-100 transition-opacity">الأسئلة الشائعة</Link></li>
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