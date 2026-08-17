"use client";

import Link from "next/link";
import { useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import Reveal from "@/components/Reveal";
import RiwaqLogo from "@/components/RiwaqLogo";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronDown,
  Clock,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  Menu,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";

const navLinks = [
  { href: "#features", label: "المميزات" },
  { href: "#simulator", label: "حاسبة الأرباح" },
  { href: "#how-it-works", label: "طريقة العمل" },
  { href: "#pricing", label: "الباقات" },
  { href: "#testimonials", label: "آراء المعلمين" },
  { href: "#faq", label: "الأسئلة الشائعة" },
];

const stats = [
  { value: "+300", label: "أكاديمية تعليمية نشطة" },
  { value: "+18K", label: "طالب مسجل بالمنصة" },
  { value: "+1,200", label: "محاضرة ودورة منشورة" },
  { value: "4.9/5", label: "تقييم رضا المعلمين" },
];

const features = [
  {
    icon: Globe,
    title: "نطاق وهوية مستقلة بالكامل",
    desc: "نطاق فرعي باسم أكاديميتك مع عزل تام للبيانات والمحاضرات وشعارك الخاص.",
    color: "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا أي عمولات",
    desc: "استقبل أموالك مباشرة عبر فودافون كاش وإنستا باي بنقرة واحدة بدون اقتطاع نسبة من مبيعاتك.",
    color: "bg-accent-50 dark:bg-accent-500/10 text-accent-700 dark:text-accent-300",
  },
  {
    icon: ShieldCheck,
    title: "حماية مشددة وعلامة مائية",
    desc: "مشغل فيديو آمن يدمج اسم وهاتف وإيميل الطالب كعلامة مائية متحركة لمنع تصوير الشاشة والتسريب.",
    color: "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300",
  },
  {
    icon: Layers,
    title: "منهج تفاعلي منظم",
    desc: "رتّب المحاضرات في وحدات وفصول مع فيديوهات، مرفقات PDF، واختبارات قياس استيعاب ذكية.",
    color: "bg-accent-50 dark:bg-accent-500/10 text-accent-700 dark:text-accent-300",
  },
  {
    icon: Users,
    title: "إدارة شاملة لشؤون الطلاب",
    desc: "لوحة تحكم تمنحك تتبع نسب إتمام الدروس، تقارير الحضور، وإيقاف الحسابات المخالفة فوراً.",
    color: "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300",
  },
  {
    icon: Zap,
    title: "كوبونات خصم وتسويق احترافي",
    desc: "أطلق حملات تسويقية بأكواد خصم مخصصة بنسبة مئوية أو قيمة ثابتة مع حد استخدام زمني.",
    color: "bg-accent-50 dark:bg-accent-500/10 text-accent-700 dark:text-accent-300",
  },
];

const steps = [
  {
    num: "01",
    title: "أنشئ أكاديميتك في 60 ثانية",
    desc: "سجّل مجاناً، واختر اسم أكاديميتك ونطاقك الخاص بدون الحاجة لبطاقة بنكية.",
  },
  {
    num: "02",
    title: "ارفع محاضراتك وحدد أسعارك",
    desc: "نظّم الدروس والاختبارات، وحدد أرقام فودافون كاش وإنستا باي لاستقبال الدفعات.",
  },
  {
    num: "03",
    title: "انشر الرابط واستقبل طلابك",
    desc: "شارك رابط الأكاديمية واعتمد اشتراكات الطلاب فوراً بنقرة واحدة وتابع أرباحك الحقيقية.",
  },
];

const plans = [
  {
    name: "التجربة المجانية",
    price: "0",
    period: "7 أيام مجانية كاملة",
    desc: "لتجربة كافة مزايا رِواق قبل أي التزام.",
    features: ["نطاق فرعي خاص", "كورس واحد متكامل", "دفع مباشر للطلاب", "مشغل فيديو محمي"],
    cta: "ابدأ مجاناً",
    href: "/register?plan=FREE",
    featured: false,
  },
  {
    name: "الباقة الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "مثالية للمعلّم المنفرد لبناء مكتبة دوراته.",
    features: [
      "حتى 5 كورسات كاملة",
      "حتى 500 طالب نشط",
      "كوبونات خصم ترويجية",
      "إدارة طلبات الاسترداد",
      "حماية العلامة المائية",
    ],
    cta: "اشترك في الأساسية",
    href: "/register?plan=BASIC",
    featured: false,
  },
  {
    name: "الباقة الاحترافية (PRO)",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "الخيار الأكثر طلباً للأكاديميات المتنامية.",
    features: [
      "حتى 25 كورساً كاملاً",
      "حتى 3,000 طالب نشط",
      "اختبارات تقييم ذكية",
      "معلمون ومساعدون إضافيون",
      "كوبونات غير محدودة",
      "تحليلات وتقارير أداء متقدمة",
      "دعم فني مخصص ذو أولوية",
    ],
    cta: "اختر الباقة الاحترافية",
    href: "/register?plan=PRO",
    featured: true,
  },
  {
    name: "المؤسسات والسناتر",
    priceMonthly: "2,499",
    priceYearly: "24,990",
    desc: "للمراكز التعليمية والمدارس الكبرى.",
    features: [
      "كورسات وطلاب بلا حدود",
      "كافة مميزات باقة PRO",
      "ربط نطاق مخصص (Custom Domain)",
      "تخصيص كامل للهوية البصرية",
      "مدير حساب ودعم VIP 24/7",
    ],
    cta: "تواصل مع مستشار رِواق",
    href: "/register?plan=ENTERPRISE",
    featured: false,
  },
];

const testimonials = [
  {
    name: "أ. د. إبراهيم الفقي",
    role: "مؤسس أكاديمية لغة الضاد",
    quote: "رِواق وفّرت عليّ آلاف الجنيهات التي كانت تذهب في عمولات المنصات الأخرى. أرباحي تصلني على فودافون كاش مباشرة والمحتوى محمي 100%.",
    rating: 5,
  },
  {
    name: "م. طارق العوضي",
    role: "مدرب علوم الحاسب والبرمجة",
    quote: "مشغل الفيديو الآمن والعلامة المائية المخصصة برقم الطالب منعت تماماً تسريب شروحاتي. تجربة الطلاب سلسلة وسهلة للغاية.",
    rating: 5,
  },
  {
    name: "أ. سارة عبد الرحمن",
    role: "معلمة فيزياء للثانوية العامة",
    quote: "خلال دقائق أطلقت أكاديميتي ورفعت أول كورس، والطلاب استطاعوا الاشتراك والتعلم فوراً بدون أي تعقيد تقني.",
    rating: 5,
  },
];

const faqs = [
  {
    q: "هل أحتاج إلى بطاقة ائتمان للتسجيل في التجربة المجانية؟",
    a: "لا على الإطلاق! يمكنك تسجيل حسابك وإنشاء أكاديميتك فوراً لمدة 7 أيام بكامل المزايا، وتستطيع الترقية في أي وقت ترغب فيه.",
  },
  {
    q: "كيف يستلم المعلم أمواله ومبيعات الكورسات؟",
    a: "تستلم أموالك مباشرة ودون أي وسيط! يقوم الطالب بالتحويل لحسابك في فودافون كاش أو إنستا باي ويرفع إيصال التحويل، وتقوم أنت بالموافقة بنقرة واحدة ليفتح المحتوى تلقائياً للطالب.",
  },
  {
    q: "كيف تحمي منصة رِواق فيديوهاتي من التسريب؟",
    a: "نستخدم مشغل فيديو محمي مع تقنية التشفير المتطورة، بالإضافة لعلامة مائية ديناميكية تظهر وتتحرك في الفيديو باسم الطالب ورقم هاتفه وبريده، مما يمنع تصوير الشاشة أو مشاركة الحساب.",
  },
  {
    q: "هل تعمل المنصة بسلاسة على الهواتف الذكية؟",
    a: "نعم، رِواق مصممة لتكون متجاوبة بالكامل وخفيفة وسريعة على هواتف الأندرويد والآيفون والأجهزة اللوحية وأجهزة الكمبيوتر.",
  },
  {
    q: "هل يمكنني الترقية من باقة إلى أخرى لاحقاً؟",
    a: "نعم بكل تأكيد، يمكنك ترقية باقتك في أي لحظة من داخل لوحة التحكم مع احتساب الأيام المتبقية من اشتراكك الحالي تلقائياً دون أي فقد للبيانات.",
  },
];

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="max-w-2xl mx-auto text-center mb-14">
      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-primary-500/20 bg-primary-500/10 text-primary-700 dark:text-primary-300 text-xs font-black tracking-wider uppercase mb-3">
        <Sparkles className="w-3.5 h-3.5 text-accent-500" />
        {eyebrow}
      </div>
      <h2 className="text-3xl md:text-5xl font-black tracking-tight text-foreground text-balance">{title}</h2>
      {subtitle && <p className="mt-4 text-base md:text-lg text-muted font-medium leading-relaxed">{subtitle}</p>}
    </div>
  );
}

export default function SaaSLandingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // ROI Calculator State
  const [studentCount, setStudentCount] = useState<number>(200);
  const [coursePrice, setCoursePrice] = useState<number>(350);

  const monthlyGross = studentCount * coursePrice;
  const traditionalCommission = Math.round(monthlyGross * 0.22); // ~22% average on other platforms
  const riwaqCost = 999; // PRO tier
  const teacherSavings = Math.max(0, traditionalCommission - riwaqCost);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/30 overflow-x-hidden" dir="rtl">
      {/* ===== TOP NAVBAR ===== */}
      <header className="sticky top-0 z-50 border-b border-border-ui bg-background/90 backdrop-blur-xl transition-all">
        <div className="max-w-7xl mx-auto px-5 h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <RiwaqLogo showText size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-bold text-muted">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:block text-sm font-bold px-4 py-2 text-foreground hover:text-primary-600 transition-colors"
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/register"
              className="text-sm font-black text-white gradient-primary hover:gradient-primary-hover rounded-xl px-5 py-2.5 shadow-lg shadow-primary-700/25 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
            >
              <span>أنشئ أكاديميتك</span>
              <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
            </Link>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl border border-border-ui bg-surface text-foreground"
              aria-label="القائمة الرئيسية"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-border-ui px-6 py-5 bg-surface space-y-3 animate-in fade-in slide-in-from-top-2">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-bold text-foreground hover:text-primary-600"
              >
                {l.label}
              </a>
            ))}
            <div className="pt-3 border-t border-border-ui/60 flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="block text-center py-2.5 text-sm font-bold text-foreground border border-border-ui rounded-xl"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="block text-center py-2.5 text-sm font-black text-white gradient-primary rounded-xl shadow-md"
              >
                ابدأ تجربتك المجانية
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ===== HERO SECTION ===== */}
      <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] pointer-events-none"></div>
        <div className="absolute top-10 start-1/4 w-[600px] h-[350px] bg-gradient-to-b from-primary-500/15 via-accent-500/10 to-transparent blur-[140px] pointer-events-none"></div>

        <div className="relative max-w-7xl mx-auto px-5 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Hero Content */}
          <div className="lg:col-span-7 text-center lg:text-start space-y-7">
            <Reveal>
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-primary-500/30 bg-primary-50/80 dark:bg-primary-500/10 text-xs font-black text-primary-800 dark:text-primary-300 shadow-sm">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-500"></span>
                </span>
                <span>صرح الأكاديميات الذكية الأول للمعلمين وصناع المحتوى</span>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[3.8rem] font-black leading-[1.18] tracking-tight text-foreground text-balance">
                ابنِ صرحك التعليمي المستقل
                <span className="block text-gradient-vibrant py-1.5">بكامل هويتك وحريتك المالية</span>
              </h1>
            </Reveal>

            <Reveal delay={240}>
              <p className="text-lg md:text-xl text-muted max-w-2xl mx-auto lg:mx-0 font-medium leading-relaxed">
                منصة سحابية متكاملة بنطاقك الخاص، تدعم الدفع المباشر عبر محافظ الهاتف دون عمولات، مع حماية صارمة للفيديوهات بعلامة مائية اسمية ذكية.
              </p>
            </Reveal>

            <Reveal delay={340}>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-8 py-4 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-xl shadow-primary-700/30 hover:scale-[1.02] active:scale-95 transition-all inline-flex items-center justify-center gap-3"
                >
                  <Rocket className="w-5 h-5 text-accent-300 animate-bounce" />
                  <span>ابدأ تجربتك المجانية (7 أيام)</span>
                  <ArrowLeft className="w-5 h-5 rtl:rotate-0" />
                </Link>
                <a
                  href="#simulator"
                  className="w-full sm:w-auto px-7 py-4 rounded-xl border-2 border-border-ui font-bold text-base bg-surface hover:border-primary-500 hover:text-primary-600 transition-all text-center flex items-center justify-center gap-2"
                >
                  <TrendingUp className="w-4 h-4 text-accent-500" />
                  <span>احسب نمو أرباحك</span>
                </a>
              </div>
            </Reveal>

            <Reveal delay={440}>
              <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs font-bold text-muted">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {["أ", "ط", "س", "م"].map((letter) => (
                      <span
                        key={letter}
                        className="w-8 h-8 rounded-full gradient-academic text-white font-black text-xs flex items-center justify-center ring-2 ring-background shadow-sm"
                      >
                        {letter}
                      </span>
                    ))}
                  </div>
                  <div className="text-start">
                    <div className="flex items-center gap-0.5" dir="ltr">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-[11px] font-black text-foreground mt-0.5">موثوق من +300 معلم ومؤسسة</p>
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-border-ui"></div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  <span>بدون بطاقة بنكية للتجربة</span>
                </div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <Wallet className="w-4 h-4 text-accent-600 dark:text-accent-400" />
                  <span>0% عمولة على المبيعات</span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Hero Live Mockup Visual */}
          <div className="lg:col-span-5 relative">
            <Reveal delay={300}>
              <div className="relative">
                {/* Glow Backdrop */}
                <div className="absolute -inset-1 bg-gradient-to-r from-primary-500 to-accent-500 rounded-3xl blur-2xl opacity-20 group-hover:opacity-40 transition duration-1000"></div>

                <div className="relative rounded-3xl border border-border-ui bg-surface shadow-2xl overflow-hidden">
                  {/* Browser Bar */}
                  <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-ui bg-surface-hover/70">
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-danger-400/80"></span>
                      <span className="w-3 h-3 rounded-full bg-warning-400/80"></span>
                      <span className="w-3 h-3 rounded-full bg-success-400/80"></span>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-background border border-border-ui text-[11px] font-bold text-muted">
                      <Lock className="w-3 h-3 text-primary-500" />
                      <span className="font-mono">academy.riwaq.com</span>
                    </div>
                    <div className="w-6"></div>
                  </div>

                  {/* Mock Dashboard Body */}
                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl gradient-primary text-white flex items-center justify-center font-black text-sm shadow-md">
                          ر
                        </div>
                        <div>
                          <p className="text-xs font-black text-foreground">أكاديمية المعالي</p>
                          <p className="text-[10px] text-muted font-bold">لوحة إدارة المحتوى</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-black text-success-700 dark:text-success-300 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-full px-3 py-1 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-success-500 animate-pulse"></span>
                        نشطة ومؤمنة
                      </span>
                    </div>

                    {/* Stats mini grid */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-2xl border border-border-ui bg-background p-3.5">
                        <p className="text-[10px] font-bold text-muted">الطلاب</p>
                        <p className="text-xl font-black text-foreground mt-0.5">342</p>
                        <span className="text-[9px] font-bold text-success-600 flex items-center gap-0.5 mt-0.5">
                          <TrendingUp className="w-2.5 h-2.5" /> +28%
                        </span>
                      </div>
                      <div className="rounded-2xl border border-border-ui bg-background p-3.5">
                        <p className="text-[10px] font-bold text-muted">الأرباح</p>
                        <p className="text-xl font-black text-accent-600 dark:text-accent-400 mt-0.5">85.4K</p>
                        <span className="text-[9px] font-bold text-muted mt-0.5">ج.م صافي</span>
                      </div>
                      <div className="rounded-2xl border border-border-ui bg-background p-3.5">
                        <p className="text-[10px] font-bold text-muted">المحاضرات</p>
                        <p className="text-xl font-black text-foreground mt-0.5">14</p>
                        <span className="text-[9px] font-bold text-primary-600 mt-0.5">محمية 100%</span>
                      </div>
                    </div>

                    {/* Live Chart Mock */}
                    <div className="rounded-2xl border border-border-ui bg-background p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">نمو المشتركين الأسبوعي</span>
                        <span className="text-[10px] font-bold text-accent-600 dark:text-accent-400 bg-accent-50 dark:bg-accent-500/10 px-2 py-0.5 rounded-md">
                          مبيعات مباشرة
                        </span>
                      </div>
                      <div className="h-24 flex items-end gap-2 pt-2">
                        {[40, 60, 50, 75, 68, 90, 100].map((h, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-t-lg transition-all duration-500 ${
                              i === 6
                                ? "gradient-gold shadow-md shadow-accent-600/30"
                                : i === 5
                                ? "gradient-primary"
                                : "bg-primary-200/50 dark:bg-primary-500/20"
                            }`}
                            style={{ height: `${h}%` }}
                          ></div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Floating Notification Badges */}
                  <div className="absolute -bottom-4 -start-4 rounded-2xl border border-border-ui bg-surface/95 backdrop-blur-md px-4 py-3 flex items-center gap-3 shadow-xl animate-float-slow">
                    <span className="w-9 h-9 rounded-xl gradient-gold text-white flex items-center justify-center shadow-md shadow-accent-600/30">
                      <BadgeCheck className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-xs font-black text-foreground">دفعة مقبولة بنجاح</p>
                      <p className="text-[10px] text-muted font-bold">إنستا باي • 450 ج.م • قبل دقيقة</p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===== STATS BAR ===== */}
      <section className="border-y border-border-ui bg-surface/60 backdrop-blur-sm relative z-10">
        <div className="max-w-7xl mx-auto px-5 py-8 md:py-10">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-6 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-border-ui">
            {stats.map((s, idx) => (
              <div key={s.label} className={`text-center ${idx > 0 ? "pt-4 md:pt-0" : ""}`}>
                <dd className="text-3xl md:text-4xl font-black text-gradient-vibrant tracking-tight">{s.value}</dd>
                <dt className="mt-1 text-xs md:text-sm font-bold text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ===== INTERACTIVE ROI / REVENUE SIMULATOR ===== */}
      <section id="simulator" className="py-20 md:py-28 scroll-mt-20 relative">
        <div className="max-w-5xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="حاسبة النمو والأرباح"
              title="كم ستوفر وتربح مع رِواق شهرياً؟"
              subtitle="قارن بين رِواق والمنصات التقليدية التي تقتطع نسبة مئوية من كل كورس تبيعه."
            />
          </Reveal>

          <Reveal delay={150}>
            <div className="glass-card-gold p-8 md:p-12 rounded-3xl border-2 border-accent-400/30 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 end-0 w-64 h-64 bg-accent-500/10 rounded-full blur-3xl pointer-events-none"></div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                {/* Sliders Area */}
                <div className="lg:col-span-7 space-y-8">
                  {/* Slider 1: Students */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-black text-foreground flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary-600" />
                        عدد الطلاب المتوقع شهرياً:
                      </label>
                      <span className="text-xl font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10 px-3.5 py-1 rounded-xl border border-primary-200 dark:border-primary-500/20">
                        {studentCount.toLocaleString("ar-EG")} طالب
                      </span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="1500"
                      step="10"
                      value={studentCount}
                      onChange={(e) => setStudentCount(Number(e.target.value))}
                      className="w-full h-3 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-primary-600"
                    />
                    <div className="flex justify-between text-[10px] font-bold text-muted mt-1.5">
                      <span>20 طالب</span>
                      <span>500 طالب</span>
                      <span>1,500 طالب</span>
                    </div>
                  </div>

                  {/* Slider 2: Course Price */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-black text-foreground flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-accent-600" />
                        متوسط سعر الكورس أو الاشتراك:
                      </label>
                      <span className="text-xl font-black text-accent-700 dark:text-accent-300 bg-accent-50 dark:bg-accent-500/10 px-3.5 py-1 rounded-xl border border-accent-200 dark:border-accent-500/20">
                        {coursePrice.toLocaleString("ar-EG")} ج.م
                      </span>
                    </div>
                    <input
                      type="range"
                      min="100"
                      max="2000"
                      step="50"
                      value={coursePrice}
                      onChange={(e) => setCoursePrice(Number(e.target.value))}
                      className="w-full h-3 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-accent-600"
                    />
                    <div className="flex justify-between text-[10px] font-bold text-muted mt-1.5">
                      <span>100 ج.م</span>
                      <span>1,000 ج.م</span>
                      <span>2,000 ج.م</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-hover border border-border-ui text-xs font-bold text-muted flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-success-600 shrink-0 mt-0.5" />
                    <span>
                      في رِواق تدفع اشتراكاً شهرياً ثابتاً فقط، وتستقبل 100% من مبالغ الطلاب مباشرة في محفظتك دون أي اقتطاع.
                    </span>
                  </div>
                </div>

                {/* Results Card */}
                <div className="lg:col-span-5 rounded-2xl gradient-academic text-white p-7 shadow-xl space-y-6">
                  <div>
                    <p className="text-xs font-bold opacity-80">إجمالي مبيعاتك المتوقعة شهرياً</p>
                    <p className="text-3xl font-black mt-1 text-white">
                      {monthlyGross.toLocaleString("ar-EG")} <span className="text-sm opacity-80 font-bold">ج.م</span>
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-white/20 text-xs">
                    <div className="flex justify-between">
                      <span className="opacity-80">عمولة المنصات التقليدية (~22%):</span>
                      <span className="font-bold text-danger-200 line-through">
                        {traditionalCommission.toLocaleString("ar-EG")} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-80">اشتراك رِواق (باقة PRO):</span>
                      <span className="font-bold text-accent-300">999 ج.م فقط</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/20">
                    <p className="text-xs font-bold text-accent-200">صافي ما توفره مع رِواق شهرياً:</p>
                    <p className="text-3xl font-black text-amber-300 mt-1">
                      +{teacherSavings.toLocaleString("ar-EG")}{" "}
                      <span className="text-sm font-bold text-white">ج.م توفير شهري</span>
                    </p>
                  </div>

                  <Link
                    href="/register?plan=PRO"
                    className="block w-full text-center py-3.5 bg-white text-primary-800 rounded-xl font-black text-sm shadow-lg hover:bg-accent-50 transition-all hover:scale-[1.02]"
                  >
                    ابدأ وجرّب رِواق مجاناً الآن
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===== FEATURES SECTION ===== */}
      <section id="features" className="py-20 md:py-28 bg-surface/50 border-y border-border-ui scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="المميزات الأكاديمية"
              title="كل أدوات التفوق التعليمي في مكان واحد"
              subtitle="وداعاً لتشتت الأدوات والبرمجيات المتفرقة. رِواق تجمع الحماية، الإدارة، والدفع في تجربة فائقة السلاسة."
            />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 100} className="h-full">
                <div className="group rounded-3xl border border-border-ui bg-surface p-8 h-full hover:border-primary-500 hover:shadow-xl hover:shadow-primary-700/10 transition-all duration-300 flex flex-col">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ${f.color} icon-bounce shadow-sm`}>
                    <f.icon className="w-7 h-7" />
                  </div>
                  <h3 className="text-xl font-black mb-3 group-hover:text-primary-600 transition-colors">
                    {f.title}
                  </h3>
                  <p className="text-sm text-muted leading-relaxed font-medium flex-1">
                    {f.desc}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS SECTION ===== */}
      <section id="how-it-works" className="py-20 md:py-28 scroll-mt-20 relative">
        <div className="max-w-6xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="طريقة العمل"
              title="ثلاث خطوات فقط لإطلاق أكاديميتك"
              subtitle="أطلق منصتك في أقل من دقيقة وبدون كتابة سطر كود واحد أو إعدادات معقدة."
            />
          </Reveal>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="hidden md:block absolute top-10 start-[15%] end-[15%] h-0.5 bg-gradient-to-l from-transparent via-primary-400/40 to-transparent"></div>
            {steps.map((s, i) => (
              <Reveal key={s.num} delay={i * 150} className="relative text-center">
                <div className="relative z-10 w-20 h-20 mx-auto rounded-2xl gradient-primary text-white flex items-center justify-center shadow-xl shadow-primary-700/30 text-2xl font-black ring-8 ring-background">
                  {s.num}
                </div>
                <h3 className="mt-7 text-xl font-black text-foreground">{s.title}</h3>
                <p className="mt-3 text-sm text-muted leading-relaxed font-medium max-w-xs mx-auto">{s.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PRICING SECTION ===== */}
      <section id="pricing" className="py-20 md:py-28 bg-surface/50 border-y border-border-ui scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-primary-500/20 bg-primary-500/10 text-primary-700 dark:text-primary-300 text-xs font-black tracking-wider uppercase mb-3">
                <GraduationCap className="w-3.5 h-3.5 text-accent-500" />
                الباقات والعضويات
              </div>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight text-foreground">
                اختر الباقة المناسبة لطموحك
              </h2>
              <p className="mt-4 text-base text-muted font-medium leading-relaxed">
                ابدأ مجاناً وبدون بطاقة بنكية، ورقِّ باقتك متى توسعت أكاديميتك وزادت أعداد طلابك.
              </p>

              {/* Billing Cycle Switcher */}
              <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-border-ui bg-surface p-1.5 shadow-sm">
                <button
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all ${
                    billingCycle === "monthly"
                      ? "gradient-primary text-white shadow-md shadow-primary-700/30"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  شهري
                </button>
                <button
                  onClick={() => setBillingCycle("yearly")}
                  className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 ${
                    billingCycle === "yearly"
                      ? "gradient-gold text-white shadow-md shadow-accent-600/30"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  <span>سنوي</span>
                  <span className="text-[10px] font-black bg-white/20 px-2 py-0.5 rounded-full">وفر شهرين</span>
                </button>
              </div>
            </div>
          </Reveal>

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
                      plan.featured
                        ? "bg-surface-hover/80 dark:bg-slate-900 text-foreground shadow-2xl border-2 border-accent-400 shadow-accent-600/15 lg:-translate-y-4"
                        : "border border-border-ui bg-surface hover:border-primary-400"
                    }`}
                  >
                    {plan.featured && (
                      <span className="absolute -top-4 right-8 gradient-gold text-white text-[11px] font-black px-4 py-1.5 rounded-full shadow-lg shadow-accent-600/40 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3" />
                        الأكثر اختياراً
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
                              plan.featured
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
                        plan.featured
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
        </div>
      </section>

      {/* ===== TESTIMONIALS SECTION ===== */}
      <section id="testimonials" className="py-20 md:py-28 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <Reveal>
            <SectionHeading eyebrow="آراء المعلمين" title="ماذا يقول رواد التعليم عن منصة رِواق؟" />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 120} className="h-full">
                <div className="rounded-3xl border border-border-ui bg-surface p-8 h-full flex flex-col shadow-sm hover:shadow-lg transition-all">
                  <div className="flex items-center gap-1 mb-5" dir="ltr">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed font-medium flex-1 text-foreground">"{t.quote}"</p>
                  <div className="flex items-center gap-3.5 mt-8 pt-6 border-t border-border-ui/60">
                    <div className="w-11 h-11 rounded-2xl gradient-primary text-white font-black text-base flex items-center justify-center shadow-md">
                      {t.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-black text-sm text-foreground">{t.name}</p>
                      <p className="text-xs text-muted font-bold">{t.role}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FAQ SECTION ===== */}
      <section id="faq" className="py-20 md:py-28 bg-surface/50 border-t border-border-ui scroll-mt-20">
        <div className="max-w-3xl mx-auto px-5">
          <Reveal>
            <SectionHeading eyebrow="الأسئلة الشائعة" title="إجابات لكل ما يدور في ذهنك" />
          </Reveal>

          <div className="space-y-3.5">
            {faqs.map((f, i) => (
              <Reveal key={f.q} delay={i * 70}>
                <div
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
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CALL TO ACTION BANNER ===== */}
      <section className="px-5 py-20 md:py-28">
        <Reveal>
          <div className="max-w-6xl mx-auto relative overflow-hidden rounded-3xl gradient-academic px-8 py-16 md:px-16 md:py-20 text-center text-white shadow-2xl shadow-primary-900/30">
            <div className="absolute inset-0 bg-grid opacity-15"></div>
            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/20 text-xs font-black">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>انضم اليوم لأكثر من 300 أكاديمية ناجحة</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-black leading-tight">
                جاهز لبناء صرحك التعليمي المستقل؟
              </h2>
              <p className="text-base md:text-lg text-white/85 font-medium leading-relaxed">
                أنشئ أكاديميتك في دقائق، وابدأ في استقبال طلابك ومبيعاتك مباشرة وبكل ثقة.
              </p>
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-9 py-4 bg-white text-primary-800 rounded-xl font-black text-base shadow-xl hover:scale-[1.03] active:scale-95 transition-all"
                >
                  أنشئ أكاديميتك مجاناً الآن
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
      <footer className="border-t border-border-ui bg-secondary-900 text-white">
        <div className="max-w-7xl mx-auto px-5 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <RiwaqLogo showText size="lg" />
            <p className="text-xs text-white/70 leading-relaxed font-medium">
              الصرح السحابي المتكامل لتمكين المعلمين وصناع المحتوى من بناء وإدارة الأكاديميات التعليمية المستقلة بأعلى معايير الأمان والربحية.
            </p>
            <p className="flex items-center gap-2 text-xs font-bold text-success-400">
              <span className="w-2 h-2 rounded-full bg-success-400 animate-pulse"></span>
              كافة أنظمة المنصة تعمل بكفاءة 99.9%
            </p>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5 text-accent-400">المنصة والأدوات</h4>
            <ul className="space-y-3 text-xs font-medium text-white/75">
              <li><a href="#features" className="hover:text-white transition-colors">المميزات الأكاديمية</a></li>
              <li><a href="#simulator" className="hover:text-white transition-colors">حاسبة الأرباح والتوفير</a></li>
              <li><a href="#how-it-works" className="hover:text-white transition-colors">طريقة إطلاق المنصة</a></li>
              <li><a href="#pricing" className="hover:text-white transition-colors">باقات الاشتراك</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5 text-accent-400">الحساب والخدمات</h4>
            <ul className="space-y-3 text-xs font-medium text-white/75">
              <li><Link href="/login" className="hover:text-white transition-colors">تسجيل الدخول</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors">إنشاء أكاديمية جديدة</Link></li>
              <li><Link href="/forgot-password" className="hover:text-white transition-colors">استعادة كلمة المرور</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-black text-sm mb-5 text-accent-400">الدعم والأمان</h4>
            <ul className="space-y-3 text-xs font-medium text-white/75">
              <li className="flex items-center gap-2"><Clock className="w-4 h-4 text-accent-400" /> دعم فني ومساعدات 24/7</li>
              <li className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-accent-400" /> حماية مشددة بالعلامة المائية</li>
              <li className="flex items-center gap-2"><Wallet className="w-4 h-4 text-accent-400" /> دفع مباشر بلا عمولات</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-5 py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-medium text-white/60">
            <p>© {new Date().getFullYear()} منصة رِواق التعليمية. جميع الحقوق محفوظة.</p>
            <p className="flex items-center gap-2">
              صنع بأعلى معايير الجودة <Rocket className="w-3.5 h-3.5 text-accent-400" />
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}