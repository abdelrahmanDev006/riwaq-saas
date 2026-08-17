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
    desc: "نطاق فرعي باسم أكاديميتك مع عزل تام للبيانات والمحاضرات وتخصيص شعارك الخاص.",
    iconColor: "text-primary-600 bg-primary-50 dark:bg-primary-500/10",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا عمولات",
    desc: "استقبل أموالك مباشرة عبر فودافون كاش وإنستا باي بنقرة واحدة بدون اقتطاع أي نسبة من مبيعاتك.",
    iconColor: "text-primary-600 bg-primary-50 dark:bg-primary-500/10",
  },
  {
    icon: ShieldCheck,
    title: "حماية مشددة وعلامة مائية",
    desc: "مشغل فيديو آمن يدمج اسم وهاتف وإيميل الطالب كعلامة مائية متحركة لمنع تصوير الشاشة والتسريب.",
    iconColor: "text-primary-600 bg-primary-50 dark:bg-primary-500/10",
  },
  {
    icon: Layers,
    title: "منهج تفاعلي منظم",
    desc: "رتّب المحاضرات في وحدات وفصول مع فيديوهات، مرفقات PDF، واختبارات قياس استيعاب ذكية.",
    iconColor: "text-primary-600 bg-primary-50 dark:bg-primary-500/10",
  },
  {
    icon: Users,
    title: "إدارة شاملة لشؤون الطلاب",
    desc: "لوحة تحكم تمنحك تتبع نسب إتمام الدروس، تقارير الحضور، وإيقاف الحسابات المخالفة فوراً.",
    iconColor: "text-primary-600 bg-primary-50 dark:bg-primary-500/10",
  },
  {
    icon: Zap,
    title: "كوبونات خصم وتسويق احترافي",
    desc: "أطلق حملات تسويقية بأكواد خصم مخصصة بنسبة مئوية أو قيمة ثابتة مع حد استخدام زمني.",
    iconColor: "text-primary-600 bg-primary-50 dark:bg-primary-500/10",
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
      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 text-xs font-bold tracking-wider mb-3">
        <Sparkles className="w-3.5 h-3.5 text-primary-600" />
        {eyebrow}
      </div>
      <h2 className="text-3xl md:text-4xl font-black tracking-tight text-foreground text-balance">{title}</h2>
      {subtitle && <p className="mt-3.5 text-base text-muted font-medium leading-relaxed">{subtitle}</p>}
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
  const traditionalCommission = Math.round(monthlyGross * 0.22);
  const riwaqCost = 999;
  const teacherSavings = Math.max(0, traditionalCommission - riwaqCost);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/20 overflow-x-hidden" dir="rtl">
      {/* ===== TOP NAVBAR ===== */}
      <header className="sticky top-0 z-50 border-b border-border-ui bg-surface/90 backdrop-blur-xl transition-all">
        <div className="max-w-7xl mx-auto px-5 h-16 md:h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <RiwaqLogo showText size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-bold text-muted">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-primary-600 transition-colors">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:block text-sm font-bold px-3 py-2 text-foreground hover:text-primary-600 transition-colors"
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/register"
              className="text-sm font-black text-white bg-primary-600 hover:bg-primary-700 rounded-xl px-5 py-2.5 shadow-sm hover:shadow-md transition-all flex items-center gap-2"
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
            <div className="pt-3 border-t border-border-ui flex flex-col gap-2">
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
                className="block text-center py-2.5 text-sm font-black text-white bg-primary-600 rounded-xl shadow-sm"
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

        <div className="relative max-w-7xl mx-auto px-5 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Hero Content */}
          <div className="lg:col-span-7 text-center lg:text-start space-y-6">
            <Reveal>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-xs font-bold text-primary-700 dark:text-primary-300">
                <span className="w-2 h-2 rounded-full bg-primary-600 animate-pulse"></span>
                <span>الصرح السحابي الأول لصناع المعرفة والأكاديميات</span>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-black leading-[1.18] tracking-tight text-foreground text-balance">
                ابنِ صرحك التعليمي المستقل
                <span className="block text-primary-600 dark:text-primary-400 py-1">بكامل هويتك وحريتك المالية</span>
              </h1>
            </Reveal>

            <Reveal delay={200}>
              <p className="text-lg md:text-xl text-muted max-w-2xl mx-auto lg:mx-0 font-medium leading-relaxed">
                منصة سحابية متكاملة بنطاقك الخاص، تدعم الدفع المباشر عبر محافظ الهاتف دون أي عمولات، مع حماية مشددة للمحاضرات بعلامة مائية ذكية.
              </p>
            </Reveal>

            <Reveal delay={300}>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-8 py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-base shadow-md shadow-primary-600/20 hover:scale-[1.01] active:scale-95 transition-all inline-flex items-center justify-center gap-2.5"
                >
                  <Rocket className="w-5 h-5 text-primary-200" />
                  <span>ابدأ تجربتك المجانية (7 أيام)</span>
                  <ArrowLeft className="w-5 h-5 rtl:rotate-0" />
                </Link>
                <a
                  href="#simulator"
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl border border-border-ui font-bold text-base bg-surface hover:bg-surface-hover hover:border-primary-500 transition-all text-center flex items-center justify-center gap-2 text-foreground"
                >
                  <TrendingUp className="w-4 h-4 text-primary-600" />
                  <span>احسب نمو أرباحك</span>
                </a>
              </div>
            </Reveal>

            <Reveal delay={400}>
              <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs font-bold text-muted">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {["أ", "ط", "س", "م"].map((letter) => (
                      <span
                        key={letter}
                        className="w-8 h-8 rounded-full bg-primary-600 text-white font-black text-xs flex items-center justify-center ring-2 ring-background shadow-sm"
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
                    <p className="text-[11px] font-bold text-foreground mt-0.5">موثوق من +300 معلم ومؤسسة</p>
                  </div>
                </div>
                <div className="hidden sm:block h-6 w-px bg-border-ui"></div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary-600" />
                  <span>بدون بطاقة بنكية للتجربة</span>
                </div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <Wallet className="w-4 h-4 text-primary-600" />
                  <span>0% عمولة على المبيعات</span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Hero Live Mockup Visual */}
          <div className="lg:col-span-5 relative">
            <Reveal delay={250}>
              <div className="relative rounded-2xl border border-border-ui bg-surface shadow-xl overflow-hidden">
                {/* Browser Bar */}
                <div className="flex items-center justify-between px-5 py-3 border-b border-border-ui bg-surface-hover">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-border-ui"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-border-ui"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-border-ui"></span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-background border border-border-ui text-[11px] font-bold text-muted">
                    <Lock className="w-3 h-3 text-primary-600" />
                    <span className="font-mono">academy.riwaq.com</span>
                  </div>
                  <div className="w-6"></div>
                </div>

                {/* Mock Dashboard Body */}
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-primary-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
                        ر
                      </div>
                      <div>
                        <p className="text-xs font-black text-foreground">أكاديمية المعالي</p>
                        <p className="text-[10px] text-muted font-bold">لوحة إدارة المحتوى</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-success-700 dark:text-success-300 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-full px-2.5 py-0.5 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-success-500 animate-pulse"></span>
                      نشطة
                    </span>
                  </div>

                  {/* Stats mini grid */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-border-ui bg-background p-3">
                      <p className="text-[10px] font-bold text-muted">الطلاب</p>
                      <p className="text-lg font-black text-foreground mt-0.5">342</p>
                      <span className="text-[9px] font-bold text-success-600 flex items-center gap-0.5 mt-0.5">
                        <TrendingUp className="w-2.5 h-2.5" /> +28%
                      </span>
                    </div>
                    <div className="rounded-xl border border-border-ui bg-background p-3">
                      <p className="text-[10px] font-bold text-muted">الأرباح</p>
                      <p className="text-lg font-black text-primary-600 dark:text-primary-400 mt-0.5">85.4K</p>
                      <span className="text-[9px] font-bold text-muted mt-0.5">ج.م صافي</span>
                    </div>
                    <div className="rounded-xl border border-border-ui bg-background p-3">
                      <p className="text-[10px] font-bold text-muted">المحاضرات</p>
                      <p className="text-lg font-black text-foreground mt-0.5">14</p>
                      <span className="text-[9px] font-bold text-primary-600 mt-0.5">محمية 100%</span>
                    </div>
                  </div>

                  {/* Live Chart Mock */}
                  <div className="rounded-xl border border-border-ui bg-background p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-foreground">نمو المشتركين الأسبوعي</span>
                      <span className="text-[10px] font-bold text-primary-600 bg-primary-50 dark:bg-primary-500/10 px-2 py-0.5 rounded-md">
                        مبيعات مباشرة
                      </span>
                    </div>
                    <div className="h-20 flex items-end gap-2 pt-2">
                      {[40, 60, 50, 75, 68, 90, 100].map((h, i) => (
                        <div
                          key={i}
                          className={`flex-1 rounded-t-md transition-all duration-500 ${
                            i === 6
                              ? "bg-primary-600"
                              : "bg-primary-200 dark:bg-primary-500/20"
                          }`}
                          style={{ height: `${h}%` }}
                        ></div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Floating Notification Badge */}
                <div className="absolute -bottom-3 -start-3 rounded-xl border border-border-ui bg-surface px-3.5 py-2.5 flex items-center gap-2.5 shadow-lg animate-float-slow">
                  <span className="w-8 h-8 rounded-lg bg-success-50 dark:bg-success-500/10 text-success-600 flex items-center justify-center">
                    <BadgeCheck className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-xs font-black text-foreground">دفعة مقبولة</p>
                    <p className="text-[10px] text-muted font-bold">إنستا باي • 450 ج.م</p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===== STATS BAR ===== */}
      <section className="border-y border-border-ui bg-surface">
        <div className="max-w-7xl mx-auto px-5 py-8">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-6 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-border-ui">
            {stats.map((s, idx) => (
              <div key={s.label} className={`text-center ${idx > 0 ? "pt-4 md:pt-0" : ""}`}>
                <dd className="text-3xl font-black text-primary-600 dark:text-primary-400 tracking-tight">{s.value}</dd>
                <dt className="mt-1 text-xs md:text-sm font-bold text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ===== INTERACTIVE ROI SIMULATOR ===== */}
      <section id="simulator" className="py-20 md:py-28 scroll-mt-20">
        <div className="max-w-5xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="حاسبة النمو والأرباح"
              title="كم ستوفر وتربح مع رِواق شهرياً؟"
              subtitle="قارن بين رِواق والمنصات التقليدية التي تقتطع نسبة مئوية من كل كورس تبيعه."
            />
          </Reveal>

          <Reveal delay={100}>
            <div className="bg-surface p-8 md:p-12 rounded-3xl border border-border-ui shadow-xl">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                {/* Sliders Area */}
                <div className="lg:col-span-7 space-y-8">
                  {/* Slider 1: Students */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary-600" />
                        عدد الطلاب المتوقع شهرياً:
                      </label>
                      <span className="text-lg font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10 px-3 py-1 rounded-xl border border-primary-200 dark:border-primary-500/20">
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
                      className="w-full h-2.5 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-primary-600"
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
                      <label className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-primary-600" />
                        متوسط سعر الكورس أو الاشتراك:
                      </label>
                      <span className="text-lg font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10 px-3 py-1 rounded-xl border border-primary-200 dark:border-primary-500/20">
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
                      className="w-full h-2.5 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-primary-600"
                    />
                    <div className="flex justify-between text-[10px] font-bold text-muted mt-1.5">
                      <span>100 ج.م</span>
                      <span>1,000 ج.م</span>
                      <span>2,000 ج.م</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-surface-hover border border-border-ui text-xs font-bold text-muted flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-success-600 shrink-0 mt-0.5" />
                    <span>
                      في رِواق تدفع اشتراكاً شهرياً ثابتاً فقط، وتستقبل 100% من مبالغ الطلاب مباشرة في محفظتك دون أي اقتطاع.
                    </span>
                  </div>
                </div>

                {/* Results Card */}
                <div className="lg:col-span-5 rounded-2xl bg-secondary-900 text-white p-7 shadow-lg space-y-6">
                  <div>
                    <p className="text-xs font-bold text-white/70">إجمالي مبيعاتك المتوقعة شهرياً</p>
                    <p className="text-3xl font-black mt-1 text-white">
                      {monthlyGross.toLocaleString("ar-EG")} <span className="text-sm font-bold text-white/70">ج.م</span>
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-white/15 text-xs">
                    <div className="flex justify-between">
                      <span className="text-white/70">عمولة المنصات التقليدية (~22%):</span>
                      <span className="font-bold text-danger-300 line-through">
                        {traditionalCommission.toLocaleString("ar-EG")} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/70">اشتراك رِواق (باقة PRO):</span>
                      <span className="font-bold text-primary-300">999 ج.م فقط</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/15">
                    <p className="text-xs font-bold text-white/70">صافي ما توفره مع رِواق شهرياً:</p>
                    <p className="text-3xl font-black text-white mt-1">
                      +{teacherSavings.toLocaleString("ar-EG")}{" "}
                      <span className="text-sm font-bold text-white/80">ج.م توفير شهري</span>
                    </p>
                  </div>

                  <Link
                    href="/register?plan=PRO"
                    className="block w-full text-center py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-md transition-all"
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
      <section id="features" className="py-20 md:py-28 bg-surface border-y border-border-ui scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="المميزات"
              title="كل ما يحتاجه المعلم في نظام واحد"
              subtitle="وداعاً لتشتت الأدوات. رِواق توحّد الحماية، الإدارة، والدفع في منصة واحدة أنيقة."
            />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 80} className="h-full">
                <div className="rounded-2xl border border-border-ui bg-background p-7 h-full hover:border-primary-400 hover:shadow-lg transition-all duration-200 flex flex-col">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 ${f.iconColor}`}>
                    <f.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black mb-2 text-foreground">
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
      <section id="how-it-works" className="py-20 md:py-28 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-5">
          <Reveal>
            <SectionHeading
              eyebrow="طريقة العمل"
              title="ثلاث خطوات فقط لإطلاق أكاديميتك"
              subtitle="أطلق منصتك في أقل من دقيقة وبدون كتابة سطر كود واحد."
            />
          </Reveal>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="hidden md:block absolute top-9 start-[15%] end-[15%] h-px bg-border-ui"></div>
            {steps.map((s, i) => (
              <Reveal key={s.num} delay={i * 120} className="relative text-center">
                <div className="relative z-10 w-18 h-18 mx-auto w-16 h-16 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-lg shadow-primary-600/20 text-xl font-black ring-4 ring-background">
                  {s.num}
                </div>
                <h3 className="mt-6 text-lg font-black text-foreground">{s.title}</h3>
                <p className="mt-2 text-sm text-muted leading-relaxed font-medium max-w-xs mx-auto">{s.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PRICING SECTION ===== */}
      <section id="pricing" className="py-20 md:py-28 bg-surface border-y border-border-ui scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 text-xs font-bold mb-3">
                <GraduationCap className="w-3.5 h-3.5 text-primary-600" />
                الباقات والأسعار
              </div>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight text-foreground">
                اختر الباقة المناسبة لنموك
              </h2>
              <p className="mt-3.5 text-base text-muted font-medium leading-relaxed">
                ابدأ مجاناً وبدون بطاقة بنكية، ورقِّ باقتك عندما تنمو أكاديميتك.
              </p>

              {/* Billing Cycle Switcher */}
              <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-border-ui bg-background p-1 shadow-sm">
                <button
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-5 py-2 rounded-full text-sm font-bold transition-all ${
                    billingCycle === "monthly"
                      ? "bg-primary-600 text-white shadow-sm"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  شهري
                </button>
                <button
                  onClick={() => setBillingCycle("yearly")}
                  className={`px-5 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 ${
                    billingCycle === "yearly"
                      ? "bg-primary-600 text-white shadow-sm"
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
                <Reveal key={plan.name} delay={i * 80} className="h-full">
                  <div
                    className={`relative flex flex-col rounded-2xl p-7 h-full transition-all duration-200 ${
                      plan.featured
                        ? "bg-secondary-900 text-white shadow-xl border-2 border-primary-500 lg:-translate-y-3"
                        : "border border-border-ui bg-background hover:border-primary-400"
                    }`}
                  >
                    {plan.featured && (
                      <span className="absolute -top-3.5 right-6 bg-primary-600 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-md">
                        الأكثر اختياراً
                      </span>
                    )}

                    <h3 className="font-black text-lg">{plan.name}</h3>
                    <div className="mt-3.5 mb-1.5 flex items-baseline gap-1.5">
                      <span className="text-4xl font-black tracking-tight">{price}</span>
                      <span className={`text-xs font-bold ${plan.featured ? "text-white/70" : "text-muted"}`}>
                        {"price" in plan ? "مجاناً" : "ج.م / " + (billingCycle === "monthly" ? "شهرياً" : "سنوياً")}
                      </span>
                    </div>
                    <p className={`text-xs font-medium mb-6 ${plan.featured ? "text-white/60" : "text-muted"}`}>{plan.desc}</p>

                    <div className={`h-px mb-6 ${plan.featured ? "bg-white/10" : "bg-border-ui"}`}></div>

                    <ul className="space-y-3 text-xs font-bold mb-8 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5 leading-relaxed">
                          <span
                            className={`mt-0.5 w-4 h-4 shrink-0 rounded-full flex items-center justify-center ${
                              plan.featured
                                ? "bg-primary-600 text-white"
                                : "bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300"
                            }`}
                          >
                            <Check className="w-2.5 h-2.5" strokeWidth={3} />
                          </span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={plan.href}
                      className={`block text-center py-3 rounded-xl font-bold text-sm transition-all ${
                        plan.featured
                          ? "bg-primary-600 hover:bg-primary-500 text-white shadow-md"
                          : "border border-border-ui bg-surface hover:bg-surface-hover hover:border-primary-400 text-foreground"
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
              <Reveal key={t.name} delay={i * 100} className="h-full">
                <div className="rounded-2xl border border-border-ui bg-surface p-7 h-full flex flex-col shadow-sm">
                  <div className="flex items-center gap-1 mb-4" dir="ltr">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed font-medium flex-1 text-foreground">"{t.quote}"</p>
                  <div className="flex items-center gap-3 mt-6 pt-5 border-t border-border-ui">
                    <div className="w-10 h-10 rounded-xl bg-primary-600 text-white font-black text-sm flex items-center justify-center">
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
      <section id="faq" className="py-20 md:py-28 bg-surface border-t border-border-ui scroll-mt-20">
        <div className="max-w-3xl mx-auto px-5">
          <Reveal>
            <SectionHeading eyebrow="الأسئلة الشائعة" title="إجابات لكل ما يدور في ذهنك" />
          </Reveal>

          <div className="space-y-3">
            {faqs.map((f, i) => (
              <Reveal key={f.q} delay={i * 60}>
                <div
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
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CALL TO ACTION BANNER ===== */}
      <section className="px-5 py-20 md:py-28">
        <Reveal>
          <div className="max-w-6xl mx-auto relative overflow-hidden rounded-3xl bg-secondary-900 px-8 py-14 md:px-16 md:py-16 text-center text-white shadow-xl">
            <div className="relative z-10 max-w-2xl mx-auto space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-primary-300" />
                <span>انضم اليوم لأكثر من 300 أكاديمية ناجحة</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-black leading-tight">
                جاهز لبناء صرحك التعليمي المستقل؟
              </h2>
              <p className="text-base text-white/80 font-medium leading-relaxed">
                أنشئ أكاديميتك في دقائق، واستقبل طلابك ومبيعاتك مباشرة وبكل ثقة.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  href="/register"
                  className="w-full sm:w-auto px-8 py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-base shadow-md transition-all"
                >
                  أنشئ أكاديميتك مجاناً الآن
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl border border-white/30 font-bold text-base hover:bg-white/10 transition-all text-white"
                >
                  تسجيل الدخول
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-border-ui bg-secondary-950 text-white">
        <div className="max-w-7xl mx-auto px-5 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <RiwaqLogo showText size="lg" />
            <p className="text-xs text-white/70 leading-relaxed font-medium">
              الصرح السحابي لتمكين المعلمين وصناع المحتوى من بناء وإدارة الأكاديميات التعليمية المستقلة بأعلى معايير الأمان والربحية.
            </p>
            <p className="flex items-center gap-2 text-xs font-bold text-success-400">
              <span className="w-2 h-2 rounded-full bg-success-400 animate-pulse"></span>
              كافة أنظمة المنصة تعمل بكفاءة 99.9%
            </p>
          </div>

          <div>
            <h4 className="font-bold text-sm mb-4 text-white">المنصة</h4>
            <ul className="space-y-2.5 text-xs font-medium text-white/70">
              <li><a href="#features" className="hover:text-white transition-colors">المميزات</a></li>
              <li><a href="#simulator" className="hover:text-white transition-colors">حاسبة الأرباح والتوفير</a></li>
              <li><a href="#how-it-works" className="hover:text-white transition-colors">طريقة العمل</a></li>
              <li><a href="#pricing" className="hover:text-white transition-colors">باقات الاشتراك</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-sm mb-4 text-white">الحساب</h4>
            <ul className="space-y-2.5 text-xs font-medium text-white/70">
              <li><Link href="/login" className="hover:text-white transition-colors">تسجيل الدخول</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors">إنشاء أكاديمية جديدة</Link></li>
              <li><Link href="/forgot-password" className="hover:text-white transition-colors">استعادة كلمة المرور</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-sm mb-4 text-white">الدعم والأمان</h4>
            <ul className="space-y-2.5 text-xs font-medium text-white/70">
              <li className="flex items-center gap-2"><Clock className="w-4 h-4 text-primary-400" /> دعم فني ومساعدات 24/7</li>
              <li className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary-400" /> حماية مشددة بالعلامة المائية</li>
              <li className="flex items-center gap-2"><Wallet className="w-4 h-4 text-primary-400" /> دفع مباشر بلا عمولات</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-5 py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-medium text-white/60">
            <p>© {new Date().getFullYear()} منصة رِواق التعليمية. جميع الحقوق محفوظة.</p>
            <p className="flex items-center gap-1.5">
              صنع بأعلى معايير الجودة <Rocket className="w-3.5 h-3.5 text-primary-400" />
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}