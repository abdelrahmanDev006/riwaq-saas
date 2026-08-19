"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import api, { clearLocalSession } from "@/lib/api";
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
  LayoutDashboard,
  Lock,
  LogOut,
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
  { href: "#top-teachers", label: "أفضل المعلمين ⭐" },
  { href: "#features", label: "المميزات" },
  { href: "#simulator", label: "حاسبة الأرباح" },
  { href: "#how-it-works", label: "طريقة العمل" },
  { href: "#pricing", label: "الباقات" },
  { href: "#testimonials", label: "آراء المعلمين" },
  { href: "#faq", label: "الأسئلة الشائعة" },
];

interface TopTeacherItem {
  tenantId: string;
  academyName: string;
  subdomain: string;
  teacher: {
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  teacherName: string;
  totalCourses: number;
  totalStudents: number;
  avgRating: number;
  totalReviews: number;
  featuredCourses: string[];
}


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
    features: [
      "7 أيام تجربة مجانية كاملة",
      "نطاق فرعي خاص بأكاديميتك",
      "كورس واحد متكامل",
      "حتى 50 طالباً مسجلاً",
      "استقبال إيصالات الدفع مباشرة",
      "مشغل فيديو محمي بعلامة مائية",
      "كود تلقائي لكل طالب",
    ],
    cta: "ابدأ مجاناً",
    href: "/register?plan=FREE",
    featured: false,
  },
  {
    name: "الباقة الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "الانطلاقة المثالية للمعلّم لبناء مكتبة دوراته وإدارة مبيعاته.",
    features: [
      "حتى 5 كورسات كاملة",
      "حتى 500 طالب نشط",
      "كوبونات خصم ترويجية",
      "إدارة وتأكيد إيصالات التحويل",
      "إدارة طلبات الاسترداد",
      "مشغل فيديو محمي بعلامة مائية",
      "تخصيص هوية وألوان الأكاديمية",
      "كود تلقائي لكل طالب وبحث ذكي",
    ],
    cta: "اشترك في الأساسية",
    href: "/register?plan=BASIC",
    featured: false,
  },
  {
    name: "الباقة الاحترافية (PRO)",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "الخيار الأكثر طلباً للأكاديميات المتنامية والمحتوى المكثف.",
    features: [
      "حتى 25 كورساً كاملاً",
      "حتى 3,000 طالب نشط",
      "تضمين وتشغيل فيديوهات يوتيوب المحمية",
      "اختبارات إلكترونية ذكية وتصحيح فوري",
      "كوبونات خصم غير محدودة",
      "تقارير وتحليلات أداء ومبيعات متقدمة",
      "كل مميزات الباقة الأساسية",
      "أولوية في الدعم الفني والمساعدة",
    ],
    cta: "اختر الباقة الاحترافية",
    href: "/register?plan=PRO",
    featured: true,
  },
  {
    name: "منصة خاصة ومستقلة",
    isCustomService: true,
    desc: "خدمة تطوير وتجهيز منصة ويب وتطبيقات تعليمية متكاملة بسيرفرات خاصة خارج النظام المشترك.",
    features: [
      "سيرفرات وبنية تحتية سحابية مستقلة 100%",
      "لوحة تحكم إدارية خاصة ومتكاملة بالكامل",
      "نطاق خاص (Custom Domain) وهوية حصرية",
      "ربط بوابات دفع إلكترونية وبنكية مباشرة",
      "كورسات وطلاب ومساحات تخزين غير محدودة",
      "إمكانية تطوير تطبيقات موبايل (iOS & Android)",
      "فريق دعم فني وتطوير مخصص لمشروعك",
    ],
    cta: "تواصل لطلب منصتك الخاصة 💬",
    href: "https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9",
    featured: false,
    badge: "خدمة مخصصة 👑",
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

const resolveAvatarSrc = (avatarUrl?: string | null): string | null => {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith("http://") || avatarUrl.startsWith("https://") || avatarUrl.startsWith("data:")) {
    return avatarUrl;
  }
  const apiBase = typeof window !== "undefined" && window.location.hostname.includes("riwaq-academy.org")
    ? "https://api.riwaq-academy.org"
    : process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "http://localhost:4000";

  const cleanBase = apiBase.replace(/\/$/, "");
  if (avatarUrl.startsWith("tenants/")) {
    return `${cleanBase}/riwaq-storage-bucket/${avatarUrl}`;
  }
  if (avatarUrl.startsWith("/")) {
    return `${cleanBase}${avatarUrl}`;
  }
  return `${cleanBase}/${avatarUrl}`;
};

export default function SaaSLandingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // User session state
  const [currentUser, setCurrentUser] = useState<{
    firstName: string;
    role: string;
    subdomain?: string | null;
    avatarUrl?: string | null;
    email?: string;
  } | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // Top Rated Teachers Showcase State
  const [topTeachers, setTopTeachers] = useState<TopTeacherItem[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);

  useEffect(() => {
    // Check if user is logged in (Teachers/Students only on public landing page)
    api.get("/auth/me")
      .then((res) => {
        if (res.data?.user) {
          // If SUPER_ADMIN, do not show in public navbar (Admin panel is completely isolated)
          if (res.data.user.role === "SUPER_ADMIN") {
            setCurrentUser(null);
            return;
          }
          setCurrentUser(res.data.user);
          if (res.data.user.subdomain) {
            localStorage.setItem("riwaq_subdomain", res.data.user.subdomain);
          }
          if (res.data.user.role) {
            localStorage.setItem("riwaq_role", res.data.user.role);
          }
          if (res.data.user.firstName) {
            localStorage.setItem("riwaq_name", res.data.user.firstName);
          }
        }
      })
      .catch(() => {
        setCurrentUser(null);
      });

    // Fetch Top Rated Teachers for Showcase
    api.get("/public/top-teachers")
      .then((res) => {
        if (res.data?.teachers && Array.isArray(res.data.teachers)) {
          setTopTeachers(res.data.teachers);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch top teachers", err);
      })
      .finally(() => {
        setLoadingTeachers(false);
      });
  }, []);


  const getAcademyUrl = () => {
    if (!currentUser?.subdomain) return "/";
    if (typeof window !== "undefined") {
      const protocol = window.location.protocol;
      const port = window.location.port ? `:${window.location.port}` : "";
      const host = window.location.hostname;
      const parts = host.split(".");
      const rootDomain = parts.length > 2 ? parts.slice(-2).join(".") : host;
      if (host === "localhost" || host === "127.0.0.1") {
        return `/${currentUser.subdomain}`;
      }
      return `${protocol}//${currentUser.subdomain}.${rootDomain}${port}/`;
    }
    return `/${currentUser.subdomain}`;
  };

  const getDashboardUrl = () => {
    if (!currentUser?.subdomain) return "/dashboard";
    if (typeof window !== "undefined") {
      const protocol = window.location.protocol;
      const port = window.location.port ? `:${window.location.port}` : "";
      const host = window.location.hostname;
      const parts = host.split(".");
      const rootDomain = parts.length > 2 ? parts.slice(-2).join(".") : host;
      if (host === "localhost" || host === "127.0.0.1") {
        return `/${currentUser.subdomain}/dashboard`;
      }
      return `${protocol}//${currentUser.subdomain}.${rootDomain}${port}/dashboard`;
    }
    return "/dashboard";
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (_err) {
      // Ignore logout errors and proceed to clear session
    }
    clearLocalSession();
    setCurrentUser(null);
    setUserDropdownOpen(false);
    window.location.href = "/login";
  };

  // ROI Calculator State
  const [studentCount, setStudentCount] = useState<number>(200);
  const [coursePrice, setCoursePrice] = useState<number>(350);
  const [commissionRate, setCommissionRate] = useState<number>(20);

  // Accurate Calculations
  const monthlyGross = studentCount * coursePrice;
  const traditionalCommission = Math.round(monthlyGross * (commissionRate / 100));
  const traditionalNetProfit = monthlyGross - traditionalCommission;

  // Plan pricing
  const riwaqCost = studentCount <= 500 ? 499 : 999;
  const riwaqPlanName = studentCount <= 500 ? "الباقة الأساسية" : "الباقة الاحترافية (PRO)";
  const riwaqNetProfit = Math.max(0, monthlyGross - riwaqCost);
  const monthlySavings = Math.max(0, traditionalCommission - riwaqCost);
  const yearlySavings = monthlySavings * 12;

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

            {currentUser ? (
              <div className="relative">
                {/* User Avatar Button (Opens Dropdown) */}
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 p-1 pl-2.5 sm:px-2.5 sm:py-1.5 rounded-full border border-border-ui bg-surface hover:border-primary-400 hover:bg-surface-hover transition-all text-foreground shadow-sm group focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                  aria-label="قائمة الحساب"
                  title="قائمة الحساب"
                >
                  <div className="relative w-8 h-8 rounded-full overflow-hidden shrink-0 border border-primary-500/30 shadow-xs">
                    {resolveAvatarSrc(currentUser.avatarUrl) ? (
                      <img
                        src={resolveAvatarSrc(currentUser.avatarUrl)!}
                        alt={currentUser.firstName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center">
                        {currentUser.firstName ? currentUser.firstName.charAt(0) : "م"}
                      </div>
                    )}
                    <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-1.5 ring-surface"></span>
                  </div>
                  <span className="hidden sm:inline text-xs font-bold truncate max-w-[100px]">
                    {currentUser.firstName}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-muted group-hover:text-foreground transition-transform duration-200 ${userDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setUserDropdownOpen(false)}
                    ></div>
                    <div className="absolute left-0 mt-2 w-60 rounded-2xl bg-surface border border-border-ui shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2">
                      {/* User Header */}
                      <div className="px-3 py-2.5 border-b border-border-ui/60 mb-1.5 bg-surface-hover/50 rounded-xl">
                        <p className="text-[11px] text-muted font-medium">مرحباً بك،</p>
                        <p className="text-sm font-black text-foreground truncate">{currentUser.firstName}</p>
                        {currentUser.subdomain && (
                          <p className="text-[11px] font-mono text-primary-600 dark:text-primary-400 mt-0.5 truncate dir-ltr text-right">
                            {currentUser.subdomain}.riwaq-academy.org
                          </p>
                        )}
                      </div>

                      {/* Option 1: Academy Storefront */}
                      <a
                        href={getAcademyUrl()}
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover hover:text-primary-600 transition-colors group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                          <Globe className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold">الأكاديمية</p>
                          <p className="text-[10px] text-muted group-hover:text-primary-500">صفحة الدروس للطلاب</p>
                        </div>
                      </a>

                      {/* Option 2: Dashboard */}
                      <a
                        href={getDashboardUrl()}
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover hover:text-primary-600 transition-colors group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                          <LayoutDashboard className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold">لوحة التحكم</p>
                          <p className="text-[10px] text-muted group-hover:text-primary-500">إدارة الدورات والطلاب</p>
                        </div>
                      </a>

                      <div className="my-1 border-t border-border-ui/60"></div>

                      {/* Option 3: Logout */}
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-right"
                      >
                        <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                          <LogOut className="w-4 h-4" />
                        </div>
                        <span>تسجيل الخروج</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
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
              </>
            )}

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
            {currentUser && (
              <div className="p-3.5 rounded-2xl bg-surface border border-border-ui mb-2 space-y-2">
                <div className="flex items-center gap-3 pb-2.5 border-b border-border-ui/60">
                  <div className="relative w-10 h-10 rounded-full overflow-hidden shrink-0 border border-primary-500/30">
                    {resolveAvatarSrc(currentUser.avatarUrl) ? (
                      <img
                        src={resolveAvatarSrc(currentUser.avatarUrl)!}
                        alt={currentUser.firstName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center">
                        {currentUser.firstName ? currentUser.firstName.charAt(0) : "م"}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-foreground truncate">{currentUser.firstName}</p>
                    {currentUser.subdomain && (
                      <p className="text-[10px] text-primary-600 dark:text-primary-400 font-mono truncate">
                        {currentUser.subdomain}.riwaq-academy.org
                      </p>
                    )}
                  </div>
                </div>

                <a
                  href={getAcademyUrl()}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 py-2 px-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
                >
                  <Globe className="w-4 h-4 text-primary-600" />
                  <span>زيارة الأكاديمية</span>
                </a>

                <a
                  href={getDashboardUrl()}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 py-2 px-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 text-indigo-600" />
                  <span>لوحة التحكم</span>
                </a>

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 py-2 px-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            )}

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

            {!currentUser && (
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
            )}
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
                <div className="flex items-center justify-between px-4 py-3 border-b border-border-ui bg-surface-hover/80 backdrop-blur-sm">
                  {/* Traffic lights */}
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 border border-rose-600/30"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 border border-amber-600/30"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 border border-emerald-600/30"></span>
                  </div>

                  {/* Real Academy Domain Address Bar */}
                  <div className="flex items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-background border border-border-ui shadow-xs text-xs font-semibold text-foreground max-w-[290px] w-full">
                    <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <Lock className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-bold">https://</span>
                    </div>
                    <span className="font-mono font-bold tracking-tight text-foreground text-xs dir-ltr">
                      elmaaly.riwaq-academy.org
                    </span>
                    <span className="text-[9px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded-md">
                      SSL
                    </span>
                  </div>

                  <div className="w-8"></div>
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
                <div className="hidden sm:flex absolute -bottom-3 -start-3 rounded-xl border border-border-ui bg-surface px-3.5 py-2.5 items-center gap-2.5 shadow-lg animate-float-slow">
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
        <div className="max-w-7xl mx-auto px-4 sm:px-5 py-8">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-border-ui">
            {stats.map((s, idx) => (
              <div key={s.label} className={`text-center ${idx > 0 ? "pt-4 md:pt-0" : ""}`}>
                <dd className="text-2xl sm:text-3xl font-black text-primary-600 dark:text-primary-400 tracking-tight">{s.value}</dd>
                <dt className="mt-1 text-xs md:text-sm font-bold text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ===== TOP RATED TEACHERS & ACADEMIES SHOWCASE ===== */}
      <section id="top-teachers" className="py-20 md:py-28 scroll-mt-20 relative overflow-hidden">
        {/* Subtle decorative background light */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-r from-primary-500/10 via-secondary-500/10 to-transparent blur-[140px] pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-5">
          <Reveal>
            <SectionHeading
              eyebrow="نخبة المعلمين والأكاديميات"
              title="الأعلى تقييماً وإقبالاً على منصة رِواق ⭐"
              subtitle="انضم إلى آلاف الطلاب الذين يتعلمون يومياً مع نخبة من أفضل المعلمين والمحاضرين في مختلف التخصصات."
            />
          </Reveal>

          {loadingTeachers ? (
            /* Loading Shimmer Skeletons */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-surface border border-border-ui rounded-3xl p-6 space-y-4 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-full bg-surface-hover" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-surface-hover rounded w-3/4" />
                      <div className="h-3 bg-surface-hover rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-10 bg-surface-hover rounded-xl w-full" />
                </div>
              ))}
            </div>
          ) : (
            /* Teacher Showcase Cards Grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {(topTeachers.length > 0
                ? topTeachers
                : [
                    {
                      tenantId: "sample-1",
                      academyName: "أكاديمية Future التعليمية",
                      subdomain: "future-academy",
                      teacher: { firstName: "أحمد", lastName: "السيد", avatarUrl: null },
                      teacherName: "أ. أحمد السيد",
                      totalCourses: 8,
                      totalStudents: 340,
                      avgRating: 4.9,
                      totalReviews: 85,
                      featuredCourses: ["فيزياء 3 ثانوي", "المراجعة النهائية"],
                    },
                    {
                      tenantId: "sample-2",
                      academyName: "منصة The Eagle للغات",
                      subdomain: "the-eagle",
                      teacher: { firstName: "محمود", lastName: "علي", avatarUrl: null },
                      teacherName: "مستر محمود علي",
                      totalCourses: 5,
                      totalStudents: 220,
                      avgRating: 4.9,
                      totalReviews: 64,
                      featuredCourses: ["اللغة الإنجليزية الشاملة", "كورس القواعد"],
                    },
                    {
                      tenantId: "sample-3",
                      academyName: "أكاديمية القمة للرياضيات",
                      subdomain: "al-qemma",
                      teacher: { firstName: "محمد", lastName: "إبراهيم", avatarUrl: null },
                      teacherName: "أ. محمد إبراهيم",
                      totalCourses: 6,
                      totalStudents: 190,
                      avgRating: 4.8,
                      totalReviews: 42,
                      featuredCourses: ["تفاضل وتكامل 3 ثانوي", "جبر وهندسة فراغية"],
                    },
                    {
                      tenantId: "sample-4",
                      academyName: "منصة الكيمياء الحديثة",
                      subdomain: "chem-modern",
                      teacher: { firstName: "خالد", lastName: "الشناوي", avatarUrl: null },
                      teacherName: "د. خالد الشناوي",
                      totalCourses: 4,
                      totalStudents: 160,
                      avgRating: 4.9,
                      totalReviews: 38,
                      featuredCourses: ["كيمياء عضوية متقدمة", "مراجعة ليلة الامتحان"],
                    },
                  ]
              ).map((t, idx) => {
                const avatar = resolveAvatarSrc(t.teacher?.avatarUrl);
                const academyUrl =
                  typeof window !== "undefined" && !window.location.hostname.includes("localhost")
                    ? `https://${t.subdomain}.riwaq-academy.org`
                    : `/${t.subdomain}`;

                return (
                  <Reveal key={t.tenantId || t.subdomain || idx} delay={idx * 80}>
                    <div className="group relative bg-surface border border-border-ui rounded-3xl p-6 flex flex-col justify-between h-full shadow-lg hover:shadow-2xl hover:shadow-primary-500/10 hover:border-primary-500/40 transition-all duration-300 hover:-translate-y-1.5 overflow-hidden">
                      {/* Top Ribbon Badge */}
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-[11px] font-black">
                          <span>⭐</span>
                          <span>{t.avgRating.toFixed(1)}</span>
                          <span className="opacity-60 font-medium">({t.totalReviews > 0 ? `${t.totalReviews} تقييم` : "ممتاز"})</span>
                        </span>

                        <span className="text-[10px] font-black text-muted bg-surface-hover px-2.5 py-1 rounded-full border border-border-ui">
                          {t.totalStudents > 0 ? `👥 +${t.totalStudents} طالب` : "🎓 أكاديمية نشطة"}
                        </span>
                      </div>

                      {/* Teacher Profile Info */}
                      <div className="flex items-center gap-3.5 mb-5">
                        <div className="relative shrink-0">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt={t.teacherName}
                              className="w-16 h-16 rounded-2xl object-cover ring-2 ring-primary-500/30 group-hover:ring-primary-500 transition-all shadow-md"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary-600 to-indigo-600 text-white font-black text-2xl flex items-center justify-center shadow-md ring-2 ring-primary-500/30">
                              {t.teacher?.firstName ? t.teacher.firstName.charAt(0) : t.academyName.charAt(0)}
                            </div>
                          )}
                          <span
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-surface flex items-center justify-center text-white text-[9px] font-bold shadow-sm"
                            title="معلم معتمد وموثق"
                          >
                            ✓
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="text-base font-black text-foreground truncate group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                            {t.teacherName}
                          </h3>
                          <p className="text-xs font-bold text-muted truncate mt-0.5">
                            {t.academyName}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-primary-600 dark:text-primary-400 mt-1 font-mono">
                            <Globe className="w-3 h-3" />
                            <span dir="ltr">{t.subdomain}.riwaq-academy.org</span>
                          </div>
                        </div>
                      </div>

                      {/* Featured Courses Tags */}
                      <div className="space-y-2 mb-6 pt-3 border-t border-border-ui/60">
                        <div className="flex items-center justify-between text-[11px] text-muted font-bold">
                          <span>المحاضرات والكورسات:</span>
                          <span className="text-foreground font-black font-mono">📚 {t.totalCourses} كورس</span>
                        </div>
                        {t.featuredCourses && t.featuredCourses.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {t.featuredCourses.map((cName, cIdx) => (
                              <span
                                key={cIdx}
                                className="text-[10px] font-bold bg-surface-hover/80 text-foreground/80 px-2 py-0.5 rounded-lg border border-border-ui truncate max-w-[180px]"
                              >
                                {cName}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Visit Academy CTA */}
                      <a
                        href={academyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-black text-xs shadow-md shadow-primary-600/20 group-hover:shadow-primary-600/40 transition-all cursor-pointer"
                      >
                        <span>زيارة الأكاديمية والتسجيل</span>
                        <ArrowLeft className="w-4 h-4 rtl:rotate-0 transition-transform group-hover:-translate-x-1" />
                      </a>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ===== INTERACTIVE ROI SIMULATOR ===== */}
      <section id="simulator" className="py-16 md:py-28 scroll-mt-20">

        <div className="max-w-5xl mx-auto px-4 sm:px-5">
          <Reveal>
            <SectionHeading
              eyebrow="حاسبة النمو والأرباح"
              title="كم ستوفر وتربح مع رِواق شهرياً؟"
              subtitle="قارن بين رِواق (0% عمولة) والمنصات والسناتر التقليدية التي تقتطع نسبة من كل طالب."
            />
          </Reveal>

          <Reveal delay={100}>
            <div className="bg-surface p-5 sm:p-8 md:p-12 rounded-2xl sm:rounded-3xl border border-border-ui shadow-xl">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                {/* Sliders Area */}
                <div className="lg:col-span-7 space-y-7">
                  {/* Slider 1: Students */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary-600" />
                        عدد الطلاب المشتركين شهرياً:
                      </label>
                      <span className="text-base font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10 px-3.5 py-1 rounded-xl border border-primary-200 dark:border-primary-500/20 font-mono">
                        {studentCount.toLocaleString("en-US")} طالب
                      </span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="1500"
                      step="10"
                      value={studentCount}
                      onChange={(e) => setStudentCount(Number(e.target.value))}
                      className="w-full h-2.5 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-primary-600"
                    />
                    <div className="flex justify-between text-[11px] font-bold text-muted mt-1.5 font-mono">
                      <span>10 طلاب</span>
                      <span>500 طالب</span>
                      <span>1,500 طالب</span>
                    </div>
                  </div>

                  {/* Slider 2: Course Price */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-primary-600" />
                        متوسط سعر الكورس أو الاشتراك الشهري:
                      </label>
                      <span className="text-base font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10 px-3.5 py-1 rounded-xl border border-primary-200 dark:border-primary-500/20 font-mono">
                        {coursePrice.toLocaleString("en-US")} ج.م
                      </span>
                    </div>
                    <input
                      type="range"
                      min="50"
                      max="2000"
                      step="25"
                      value={coursePrice}
                      onChange={(e) => setCoursePrice(Number(e.target.value))}
                      className="w-full h-2.5 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-primary-600"
                    />
                    <div className="flex justify-between text-[11px] font-bold text-muted mt-1.5 font-mono">
                      <span>50 ج.م</span>
                      <span>1,000 ج.م</span>
                      <span>2,000 ج.م</span>
                    </div>
                  </div>

                  {/* Commission Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-muted">
                        نسبة عمولة المنصات التقليدية / السنتر للمقارنة:
                      </label>
                      <span className="text-xs font-black text-rose-600 dark:text-rose-400 font-mono">
                        {commissionRate}%
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[15, 20, 25, 30].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setCommissionRate(rate)}
                          className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                            commissionRate === rate
                              ? "bg-rose-500 text-white shadow-sm"
                              : "bg-surface-hover border border-border-ui text-muted hover:text-foreground"
                          }`}
                        >
                          {rate}% عمولة
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-hover/80 border border-border-ui text-xs font-medium text-foreground flex items-start gap-3">
                    <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      مع رِواق، تستقبل <strong className="font-bold text-emerald-600">100% من مبيعاتك مباشرة في محفظتك</strong> (إنستا باي، فودافون كاش) مقابل اشتراك شهري ثابت وبدون أي نسبة مقتطعة من أرباحك.
                    </p>
                  </div>
                </div>

                {/* Results Card */}
                <div className="lg:col-span-5 rounded-3xl bg-secondary-900 text-white p-7 md:p-8 shadow-2xl space-y-6">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary-300">
                      إجمالي مبيعاتك الشهرية الكلية
                    </span>
                    <p className="text-3xl md:text-4xl font-black mt-1 text-white font-mono">
                      {monthlyGross.toLocaleString("en-US")}{" "}
                      <span className="text-sm font-bold text-white/70">ج.م</span>
                    </p>
                  </div>

                  {/* Side-by-side comparison */}
                  <div className="space-y-3 pt-4 border-t border-white/15 text-xs">
                    <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                      <div className="flex justify-between text-white/70">
                        <span>مع المنصات التقليدية ({commissionRate}% عمولة):</span>
                        <span className="font-mono font-bold text-rose-400">
                          -{traditionalCommission.toLocaleString("en-US")} ج.م
                        </span>
                      </div>
                      <div className="flex justify-between text-white/90 font-bold">
                        <span>صافي دخلك المتبقي:</span>
                        <span className="font-mono text-white">
                          {traditionalNetProfit.toLocaleString("en-US")} ج.م
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-primary-950/40 border border-primary-500/30 space-y-1.5">
                      <div className="flex justify-between text-primary-200">
                        <span>مع رِواق ({riwaqPlanName}):</span>
                        <span className="font-mono font-bold text-primary-300">
                          {riwaqCost} ج.م فقط (0% عمولة)
                        </span>
                      </div>
                      <div className="flex justify-between text-white font-black">
                        <span>صافي ما تستلمه في محفظتك:</span>
                        <span className="font-mono text-emerald-400 text-sm">
                          {riwaqNetProfit.toLocaleString("en-US")} ج.م
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Highlights Summary */}
                  <div className="pt-3 border-t border-white/15">
                    <p className="text-xs font-bold text-primary-200">صافي ما توفره وتربحه إضافياً مع رِواق:</p>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl md:text-4xl font-black text-emerald-400 font-mono">
                        +{monthlySavings.toLocaleString("en-US")}
                      </span>
                      <span className="text-xs font-bold text-white/80">ج.م شهرياً</span>
                    </div>
                    <p className="text-xs text-white/70 font-medium mt-1">
                      (يعادل توفير <strong className="text-white font-mono">+{yearlySavings.toLocaleString("en-US")} ج.م</strong> سنوياً في جيبك)
                    </p>
                  </div>

                  <Link
                    href={`/register?plan=${studentCount <= 500 ? "BASIC" : "PRO"}`}
                    className="block w-full text-center py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-md transition-all"
                  >
                    ابدأ تجربتك المجانية واحتفظ بكامل أرباحك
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
                <Reveal key={plan.name} delay={i * 80} className="h-full">
                  <div
                    className={`relative flex flex-col rounded-2xl p-7 h-full transition-all duration-200 ${
                      plan.featured
                        ? "bg-secondary-900 text-white shadow-xl border-2 border-primary-500 lg:-translate-y-3"
                        : isCustom
                        ? "border-2 border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 hover:border-amber-500 shadow-md"
                        : "border border-border-ui bg-background hover:border-primary-400"
                    }`}
                  >
                    {plan.featured && (
                      <span className="absolute -top-3.5 right-6 bg-primary-600 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-md">
                        الأكثر اختياراً
                      </span>
                    )}

                    {isCustom && (
                      <span className="absolute -top-3.5 right-6 bg-amber-500 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-md">
                        {plan.badge || "خدمة مخصصة 👑"}
                      </span>
                    )}

                    <h3 className="font-black text-lg">{plan.name}</h3>
                    <div className="mt-3.5 mb-1.5 flex items-baseline gap-1.5">
                      <span className={`${isCustom ? "text-2xl" : "text-4xl"} font-black tracking-tight`}>{price}</span>
                      <span className={`text-xs font-bold ${plan.featured ? "text-white/70" : isCustom ? "text-amber-700 dark:text-amber-300" : "text-muted"}`}>
                        {isCustom ? "حسب المتطلبات" : "price" in plan ? "مجاناً" : "ج.م / " + (billingCycle === "monthly" ? "شهرياً" : "سنوياً")}
                      </span>
                    </div>
                    <p className={`text-xs font-medium mb-6 ${plan.featured ? "text-white/60" : "text-muted"}`}>{plan.desc}</p>

                    <div className={`h-px mb-6 ${plan.featured ? "bg-white/10" : "bg-border-ui"}`}></div>

                    <ul className="space-y-3 text-xs font-bold mb-8 flex-1">
                      {plan.features.map((f: string) => (
                        <li key={f} className="flex items-start gap-2.5 leading-relaxed">
                          <span
                            className={`mt-0.5 w-4 h-4 shrink-0 rounded-full flex items-center justify-center ${
                              plan.featured
                                ? "bg-primary-600 text-white"
                                : isCustom
                                ? "bg-amber-500 text-white"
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
                          plan.featured
                            ? "bg-primary-600 hover:bg-primary-500 text-white shadow-md"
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