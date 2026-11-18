"use client";

import * as React from "react";
import RiwaqLogo from "@/components/RiwaqLogo";
import {
  Button,
  Badge,
  Input,
  Textarea,
  Select,
  Modal,
  ConfirmDialog,
  PageHeader,
  SectionHeader,
  Alert,
  ProgressBar,
  MetricStrip,
  DataTableShell,
} from "@/components/ui";
import StarRating from "@/components/ui/StarRating";
import PaginationBar from "@/components/PaginationBar";
import { TeacherOnboardingCard } from "@/components/TeacherOnboarding";
import type { OnboardingData } from "@/lib/teacherOnboarding";
import { useTheme } from "next-themes";
import {
  Users,
  GraduationCap,
  TrendingUp,
  DollarSign,
  Sun,
  Moon,
  Search,
  Download,
  Laptop,
  X,
  ArrowLeft,
  KeyRound,
  Fingerprint,
  Shield,
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
} from "lucide-react";

export default function DesignSystemShowcasePage() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(3);
  const [demoText, setDemoText] = React.useState("أحمد الشامي");
  const [demoSelect, setDemoSelect] = React.useState("active");
  const [selectedFont, setSelectedFont] = React.useState("Cairo");
  const [onboardingStage, setOnboardingStage] = React.useState<number>(1);
  const [activeLoginConcept, setActiveLoginConcept] = React.useState<"linear" | "stripe" | "compact">("linear");
  const [loginEmail, setLoginEmail] = React.useState("admin@riwaq.com");
  const [loginPassword, setLoginPassword] = React.useState("••••••••••••");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loginTab, setLoginTab] = React.useState<"password" | "passkey">("password");
  const [loginFeedback, setLoginFeedback] = React.useState<string | null>(null);
  const [rememberDevice, setRememberDevice] = React.useState(true);

  const sampleOnboardingData: OnboardingData = {
    user: {
      id: "user_demo",
      phone: onboardingStage >= 1 ? "01012345678" : null,
    },
    tenant: {
      name: "أكاديمية كيف التعليمية",
      subdomain: "how",
      vodafoneCashNumber: onboardingStage >= 2 ? "01012345678" : null,
      instaPayId: onboardingStage >= 2 ? "teacher@instapay" : null,
    },
    publishedCourses: onboardingStage >= 5 ? 1 : 0,
    course:
      onboardingStage >= 3
        ? {
            id: "course_demo",
            title: "دورة المحادثة المتقدمة",
            price: 250,
            isPublished: onboardingStage >= 5,
            modules:
              onboardingStage >= 4
                ? [
                    {
                      lessons: [
                        {
                          videoUrl: "https://example.com/v.mp4",
                          description: "مقدمة الدورة",
                        },
                      ],
                    },
                  ]
                : [],
          }
        : null,
  };


  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && (resolvedTheme === "dark" || theme === "dark");

  const sampleMetrics = [
    {
      label: "الطلاب النشطون",
      value: "18,420",
      delta: "+12% هذا الشهر",
      tone: "positive" as const,
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "نسبة إكمال المقررات",
      value: "84.6%",
      delta: "+3.2%",
      tone: "positive" as const,
      icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "إجمالي الإيرادات",
      value: "142,500 ر.س",
      delta: "+18.4%",
      tone: "positive" as const,
      hint: "مقارنة بالشهر الماضي",
      icon: <DollarSign className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "معدل الرضا والتقييم",
      value: "4.9 / 5.0",
      hint: "بناءً على 1,240 تقييماً",
      icon: <TrendingUp className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-canvas text-foreground selection:bg-primary-200 selection:text-primary-900"
      style={{ fontFamily: `var(--font-${selectedFont.toLowerCase().replace(/ /g, "-")}, "${selectedFont}", sans-serif)` }}>
      <header className="sticky top-0 z-40 border-b border-border-ui bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <RiwaqLogo size="md" />
            <Badge variant="primary">نظام التصميم المعتمد v1.0</Badge>
          </div>
          <div className="flex items-center gap-2">
            {mounted && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                className="gap-2"
              >
                {isDark ? <Sun className="h-4 w-4 text-warning-500" /> : <Moon className="h-4 w-4 text-primary-600" />}
                <span>{isDark ? "الوضع الفاتح" : "الوضع الداكن"}</span>
              </Button>
            )}
            <a
              href="#admin-login-concepts"
              className="px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-black transition-colors"
            >
              نماذج دخول الإدارة ⭐
            </a>
            <Button size="sm" variant="outline" onClick={() => setIsModalOpen(true)}>
              معاينة Modal
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          title="معاينة حية لهوية ونظام تصميم رِواق"
          description="استعراض حي للمكونات البرمجية، الشعار الخطي، شريط الإحصائيات، والألوان المعتمدة بدون جدار كروت."
          actions={
            <div className="flex gap-2">
              <Badge variant="success" dot>50/50 اختبارات ناجحة</Badge>
              <Badge variant="accent">WCAG AA Compliant</Badge>
            </div>
          }
        />

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeader
              title="0. بطاقة تجهيز الأكاديمية المبسطة (Compact Onboarding Stepper)"
              description="التصميم الجديد المضغوط: شريط أفقي موحد بارتفاع منخفض يمنع ابتلاع الشاشة ويبقي الإحصائيات ظاهرة."
            />
            <div className="flex items-center gap-2 bg-surface p-1.5 rounded-xl border border-border-ui text-xs">
              <span className="font-bold text-muted ps-2">مستوى الإنجاز:</span>
              {[0, 1, 2, 3, 4].map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setOnboardingStage(stage)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    onboardingStage === stage
                      ? "bg-primary-600 text-white shadow-xs"
                      : "text-muted hover:text-foreground hover:bg-surface-hover"
                  }`}
                >
                  {stage === 0 ? "0%" : stage === 1 ? "25%" : stage === 2 ? "50%" : stage === 3 ? "75%" : "100%"}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border-ui bg-surface-hover/20 p-4">
            <TeacherOnboardingCard
              data={sampleOnboardingData}
              frozen={false}
              previewUrl="http://how.localhost:3000"
              onDismiss={() => {}}
            />

            <div className="mt-4 pt-4 border-t border-border-ui/60">
              <p className="text-xs font-bold text-muted mb-3">
                لوحة الإحصائيات (تظهر مباشرة أسفل شريط البداية دون أن تُدفع لأسفل الصفحة):
              </p>
              <MetricStrip items={sampleMetrics} />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <SectionHeader
            title="0.1 ثلاثة تصاميم احترافية جديدة لإشعار التثبيت (بدون حبس اللوجو داخل بوكس)"
            description="تصاميم عصرية خالية من الصناديق المشوهة: اللوجو يظهر بهيبته الأصلية وبخطه العربي المعماري الحر، مع ألوان وتفاصيل فائقة الدقة."
          />

          <div className="grid grid-cols-1 gap-6">
            {/* Concept A: The Linear / Vercel Ultra-Clean Toast */}
            <div className="rounded-2xl border border-border-ui bg-surface-hover/20 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="primary">التصميم الأول</Badge>
                  <h4 className="text-sm font-black text-foreground">
                    البطاقة الزجاجية الحرة (Linear / Vercel Ultra-Clean Toast)
                  </h4>
                </div>
                <span className="text-xs text-muted font-bold">اللوجو حر تماماً بدون أي إطار</span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                بطاقة عائمة خفيفة وعصرية أسفل الصفحة: يظهر شعار «رِواق» بكامل هيبته وانسيابيته بدون حشره داخل أي مربع أو دائرة، مع فاصل رأسي أنيق، ونص واضح وزر أسود/أزرق فخم.
              </p>

              <div className="p-4 sm:p-6 bg-canvas/80 rounded-xl border border-border-ui flex items-center justify-center">
                <div className="max-w-xl w-full rounded-2xl border border-border-ui/80 bg-surface/95 backdrop-blur-xl p-3.5 sm:p-4 shadow-xl shadow-foreground/[0.04] flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 text-foreground transition-all">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Free Wordmark without ANY bounding box or background color */}
                    <div className="shrink-0 flex items-center">
                      <img
                        src="/brand/riwaq-wordmark.svg"
                        alt="رِواق"
                        className="h-8 w-auto object-contain dark:hidden"
                      />
                      <img
                        src="/brand/riwaq-wordmark-inverse.svg"
                        alt="رِواق"
                        className="h-8 w-auto object-contain hidden dark:block"
                      />
                    </div>

                    {/* Subtle divider */}
                    <div className="h-6 w-px bg-border-ui shrink-0 hidden sm:block" />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs sm:text-sm font-black text-foreground">
                          تطبيق رِواق المستقل
                        </h4>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-surface-hover text-muted font-bold border border-border-ui">
                          سطح المكتب
                        </span>
                      </div>
                      <p className="text-[11px] text-muted truncate mt-0.5">
                        تصفح سلس وسريع للمحاضرات بدون شريط المتصفح
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ms-auto sm:ms-0">
                    <button
                      type="button"
                      className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-black rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer"
                    >
                      تثبيت البرنامج
                    </button>
                    <button
                      type="button"
                      className="p-1.5 text-muted hover:text-foreground rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
                      title="إغلاق"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Concept B: macOS Native Sheet (Hardware Icon + Wordmark) */}
            <div className="rounded-2xl border border-border-ui bg-surface-hover/20 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="accent">التصميم الثاني</Badge>
                  <h4 className="text-sm font-black text-foreground">
                    إشعار نظام التشغيل المعتمد (macOS / Windows Native Sheet)
                  </h4>
                </div>
                <span className="text-xs text-muted font-bold">أيقونة جهاز عصرية + شعار حر</span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                بدلاً من وضع اللوجو كأيقونة تطبيق، نستخدم أيقونة جهاز/شاشة تقنية نحيفة (Hardware Icon) ونضع اسم وشعار «رِواق» بشكل طبيعي في سياق النص، مع زرين كبسوليين بنمط أنظمة التشغيل الحديثة.
              </p>

              <div className="p-4 sm:p-6 bg-canvas/80 rounded-xl border border-border-ui flex items-center justify-center">
                <div className="max-w-lg w-full rounded-2xl border border-border-ui bg-surface/95 backdrop-blur-xl p-4 shadow-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-surface-hover border border-border-ui text-primary-600 flex items-center justify-center shrink-0">
                      <Laptop className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-muted">تطبيق</span>
                        <img
                          src="/brand/riwaq-wordmark.svg"
                          alt="رِواق"
                          className="h-5 w-auto object-contain dark:hidden"
                        />
                        <img
                          src="/brand/riwaq-wordmark-inverse.svg"
                          alt="رِواق"
                          className="h-5 w-auto object-contain hidden dark:block"
                        />
                      </div>
                      <p className="text-xs font-black text-foreground mt-0.5">
                        جاهز للتثبيت كبرنامج أساسي على جهازك
                      </p>
                      <p className="text-[11px] text-muted truncate mt-0.5">
                        تشغيل مباشر بنقرة واحدة من شريط المهام
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ms-auto sm:ms-0">
                    <button
                      type="button"
                      className="px-3.5 py-1.5 bg-foreground text-background hover:opacity-90 text-xs font-black rounded-xl transition-all shadow-xs"
                    >
                      تثبيت الآن
                    </button>
                    <button
                      type="button"
                      className="text-xs font-bold text-muted hover:text-foreground px-2 py-1 transition-colors"
                    >
                      ليس الآن
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Concept C: Editorial Top Utility Strip */}
            <div className="rounded-2xl border border-border-ui bg-surface-hover/20 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="success">التصميم الثالث</Badge>
                  <h4 className="text-sm font-black text-foreground">
                    الشريط العلوي المدمج الفاخر (Top Announcement / Utility Strip)
                  </h4>
                </div>
                <span className="text-xs text-muted font-bold">لا يطفو فوق الشاشة ولا يحجب شيئاً</span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                شريط نحيف جداً وأنيق يثبت في أعلى الصفحة أسفل الناف بار مباشرة كإشعار ذكي لطيف؛ لا يغطي الكروت أو الجداول في الأسفل، ويظهر كلمة «رِواق» الأصلية بسلاسة متناهية.
              </p>

              <div className="p-4 sm:p-6 bg-canvas/80 rounded-xl border border-border-ui flex items-center justify-center">
                <div className="w-full rounded-2xl border border-primary-200/80 dark:border-primary-800/60 bg-primary-50/50 dark:bg-primary-950/20 px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-primary-100 dark:bg-primary-900/60 text-primary-600 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="font-bold text-muted">احصل على تجربة أفضل:</span>
                      <img
                        src="/brand/riwaq-wordmark.svg"
                        alt="رِواق"
                        className="h-5 w-auto object-contain inline-block dark:hidden"
                      />
                      <img
                        src="/brand/riwaq-wordmark-inverse.svg"
                        alt="رِواق"
                        className="h-5 w-auto object-contain hidden dark:inline-block"
                      />
                      <span className="text-foreground font-black">
                        متاح الآن للتنزيل كبرنامج مستقل على جهازك لسرعة أكبر وسلاسة تامة.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ms-auto sm:ms-0">
                    <button
                      type="button"
                      className="px-3.5 py-1 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-lg text-xs shadow-2xs transition-colors flex items-center gap-1"
                    >
                      <span>تثبيت البرنامج</span>
                      <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
                    </button>
                    <button
                      type="button"
                      className="p-1 text-muted hover:text-foreground rounded-md hover:bg-surface-hover transition-colors"
                      title="إغلاق"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="admin-login-concepts" className="space-y-6 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SectionHeader
              title="0.2 إعادة تصميم وتجريد صفحة دخول الإدارة (Admin Login Simplification)"
              description="بدائل معمارية راقية تستبدل الواجهة القديمة المزدحمة بالكروت الدعائية، بواجهة سيادية فائقة البساطة والتركيز على نمط كبرى منصات التقنية (Linear / Vercel / Stripe)."
            />
            <div className="flex items-center gap-1.5 bg-surface p-1.5 rounded-xl border border-border-ui text-xs">
              <span className="font-bold text-muted ps-2">النموذج المعروض:</span>
              <button
                type="button"
                onClick={() => { setActiveLoginConcept("linear"); setLoginFeedback(null); }}
                className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                  activeLoginConcept === "linear"
                    ? "bg-primary-600 text-white shadow-xs"
                    : "text-muted hover:text-foreground hover:bg-surface-hover"
                }`}
              >
                1. التبسيط المباشر (Linear) ⭐
              </button>
              <button
                type="button"
                onClick={() => { setActiveLoginConcept("stripe"); setLoginFeedback(null); }}
                className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                  activeLoginConcept === "stripe"
                    ? "bg-primary-600 text-white shadow-xs"
                    : "text-muted hover:text-foreground hover:bg-surface-hover"
                }`}
              >
                2. التبويب المنفصل (Stripe)
              </button>
              <button
                type="button"
                onClick={() => { setActiveLoginConcept("compact"); setLoginFeedback(null); }}
                className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                  activeLoginConcept === "compact"
                    ? "bg-primary-600 text-white shadow-xs"
                    : "text-muted hover:text-foreground hover:bg-surface-hover"
                }`}
              >
                3. الكرت المضغوط (Compact)
              </button>
            </div>
          </div>

          {/* Live Interactive Preview Shell */}
          <div className="rounded-2xl border border-border-ui bg-surface-hover/20 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-black text-foreground">المعاينة الحية التفاعلية</span>
                <span className="text-muted">| جرب إدخال البيانات، إظهار كلمة المرور، أو التبديل بين نماذج الدخول</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={activeLoginConcept === "linear" ? "primary" : activeLoginConcept === "stripe" ? "accent" : "success"}>
                  {activeLoginConcept === "linear"
                    ? "نموذج Linear: بساطة مطلقة وتركيز حبري"
                    : activeLoginConcept === "stripe"
                    ? "نموذج Stripe: فصل كامل بين كلمة المرور والـ Passkey"
                    : "نموذج Compact: كرت زجاجي مدمج بأقل ارتفاع رأسي"}
                </Badge>
              </div>
            </div>

            {/* Simulated Viewport Frame */}
            <div className="rounded-xl border border-border-ui overflow-hidden shadow-2xl bg-canvas transition-all">
              {/* Mock Browser Top bar */}
              <div className="bg-surface border-b border-border-ui px-4 py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                    <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                    <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  </div>
                  <div className="h-4 w-px bg-border-ui mx-1" />
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-canvas border border-border-ui text-muted text-[11px] font-mono select-none" dir="ltr">
                    <Lock className="w-3 h-3 text-emerald-500" />
                    <span>riwaq.com/admin</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted font-bold hidden sm:inline">منظومة الإدارة السيادية</span>
                  <div className="h-2 w-2 rounded-full bg-primary-500" />
                </div>
              </div>

              {/* Viewport Content */}
              <div className="relative py-12 px-4 sm:px-6 min-h-[560px] flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary-500/5 via-canvas to-canvas overflow-hidden">
                {/* Background ambient lighting */}
                <div className="absolute top-0 right-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pointer-events-none -z-0" />
                <div className="absolute bottom-0 left-1/4 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -z-0" />

                {/* CONCEPT 1: LINEAR STYLE */}
                {activeLoginConcept === "linear" && (
                  <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-border-ui/80 bg-surface/90 backdrop-blur-xl p-6 sm:p-8 shadow-xl shadow-foreground/[0.03] space-y-6">
                    <div className="text-center space-y-3">
                      <div className="flex justify-center">
                        <RiwaqLogo size="md" inverse={isDark} />
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-[11px] font-black border border-primary-500/20">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>لوحة الإدارة المركزية</span>
                      </div>
                      <h3 className="text-lg font-black text-foreground">تسجيل الدخول للنظام</h3>
                      <p className="text-xs text-muted">
                        أدخل بيانات حسابك السيادي أو استخدم مفتاح الأمان الموثّق
                      </p>
                    </div>

                    {loginFeedback && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold text-center flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{loginFeedback}</span>
                      </div>
                    )}

                    <form onSubmit={(e) => { e.preventDefault(); setLoginFeedback("تم التحقق بنجاح! يتم توجيهك للوحة التحكم..."); }} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-foreground">البريد الإلكتروني</label>
                        <div className="relative">
                          <input
                            type="email"
                            dir="ltr"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            className="w-full h-11 px-3.5 ps-10 rounded-xl bg-canvas border border-border-ui text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all font-mono"
                            placeholder="admin@riwaq.com"
                            required
                          />
                          <Mail className="w-4 h-4 text-muted absolute start-3.5 top-3.5 pointer-events-none" />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-foreground">كلمة المرور</label>
                          <span className="text-[11px] text-muted font-medium">مشفرة بأمان</span>
                        </div>
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            dir="ltr"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="w-full h-11 px-3.5 ps-10 pe-10 rounded-xl bg-canvas border border-border-ui text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all font-mono"
                            placeholder="••••••••••••"
                            required
                          />
                          <Lock className="w-4 h-4 text-muted absolute start-3.5 top-3.5 pointer-events-none" />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute end-3 top-3 p-1 text-muted hover:text-foreground rounded-lg transition-colors cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full h-11 bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white font-black text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer mt-1"
                      >
                        <Shield className="w-4 h-4" />
                        <span>تسجيل الدخول</span>
                      </button>
                    </form>

                    <div className="relative flex items-center justify-center my-4">
                      <div className="border-t border-border-ui w-full" />
                      <span className="bg-surface px-3 text-[11px] font-bold text-muted uppercase absolute">أو</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setLoginFeedback("جاري استدعاء نافذة WebAuthn / Passkey...")}
                      className="w-full h-11 bg-surface hover:bg-surface-hover border border-border-ui hover:border-primary-500/40 text-foreground font-black text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Fingerprint className="w-4 h-4 text-primary-600" />
                      <span>الدخول السريع عبر مفتاح الأمان (Passkey)</span>
                    </button>

                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        className="text-xs text-muted hover:text-foreground font-medium transition-colors inline-flex items-center gap-1"
                      >
                        <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
                        <span>العودة للمنصة الرئيسية</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* CONCEPT 2: STRIPE CLEAN TABS */}
                {activeLoginConcept === "stripe" && (
                  <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-border-ui/80 bg-surface/90 backdrop-blur-xl p-6 sm:p-8 shadow-xl shadow-foreground/[0.03] space-y-6">
                    <div className="text-center space-y-3">
                      <div className="flex justify-center">
                        <RiwaqLogo size="md" inverse={isDark} />
                      </div>
                      <h3 className="text-lg font-black text-foreground">لوحة التحكم السيادية</h3>
                    </div>

                    {/* Segmented Control Tabs */}
                    <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-hover/80 border border-border-ui text-xs font-black">
                      <button
                        type="button"
                        onClick={() => { setLoginTab("password"); setLoginFeedback(null); }}
                        className={`py-2 rounded-lg transition-all flex items-center justify-center gap-2 ${
                          loginTab === "password"
                            ? "bg-surface text-foreground shadow-xs border border-border-ui/60"
                            : "text-muted hover:text-foreground"
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>كلمة المرور</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setLoginTab("passkey"); setLoginFeedback(null); }}
                        className={`py-2 rounded-lg transition-all flex items-center justify-center gap-2 ${
                          loginTab === "passkey"
                            ? "bg-surface text-foreground shadow-xs border border-border-ui/60"
                            : "text-muted hover:text-foreground"
                        }`}
                      >
                        <Fingerprint className="w-3.5 h-3.5 text-primary-600" />
                        <span>مفتاح الأمان (Passkey)</span>
                      </button>
                    </div>

                    {loginFeedback && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold text-center flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{loginFeedback}</span>
                      </div>
                    )}

                    {loginTab === "password" ? (
                      <form onSubmit={(e) => { e.preventDefault(); setLoginFeedback("تم تسجيل الدخول بنجاح!"); }} className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-foreground">البريد الإلكتروني</label>
                          <input
                            type="email"
                            dir="ltr"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-canvas border border-border-ui text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono"
                            placeholder="admin@riwaq.com"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-foreground">كلمة المرور</label>
                          <input
                            type={showPassword ? "text" : "password"}
                            dir="ltr"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-canvas border border-border-ui text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono"
                            placeholder="••••••••••••"
                            required
                          />
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1">
                          <label className="flex items-center gap-2 cursor-pointer text-muted select-none">
                            <input
                              type="checkbox"
                              checked={rememberDevice}
                              onChange={(e) => setRememberDevice(e.target.checked)}
                              className="rounded border-border-ui text-primary-600 focus:ring-primary-500"
                            />
                            <span>تذكر هذا الجهاز الموثوق</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="w-full h-11 bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white font-black text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>متابعة الدخول</span>
                          <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
                        </button>
                      </form>
                    ) : (
                      <div className="space-y-5 py-3 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-primary-500/10 text-primary-600 flex items-center justify-center mx-auto border border-primary-500/20">
                          <Fingerprint className="w-8 h-8" />
                        </div>
                        <div className="space-y-1.5">
                          <h4 className="text-sm font-black text-foreground">المصادقة البيومترية ومفاتيح FIDO2</h4>
                          <p className="text-xs text-muted leading-relaxed">
                            استخدم Touch ID أو Face ID أو مفتاح YubiKey المتصل بجهازك للمصادقة الفورية بدون كلمات مرور.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLoginFeedback("تمت المصادقة عبر Passkey بنجاح!")}
                          className="w-full h-11 bg-foreground text-background hover:opacity-90 font-black text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Fingerprint className="w-4 h-4" />
                          <span>مصادقة عبر مفتاح الأمان</span>
                        </button>
                      </div>
                    )}

                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        className="text-xs text-muted hover:text-foreground font-medium transition-colors"
                      >
                        العودة للمنصة الرئيسية
                      </button>
                    </div>
                  </div>
                )}

                {/* CONCEPT 3: COMPACT GLASS */}
                {activeLoginConcept === "compact" && (
                  <div className="relative z-10 w-full max-w-[460px] rounded-2xl border border-border-ui/80 bg-surface/95 backdrop-blur-2xl p-6 shadow-2xl shadow-foreground/[0.04] space-y-5">
                    <div className="flex items-center gap-3 border-b border-border-ui/60 pb-4">
                      <RiwaqLogo size="sm" inverse={isDark} />
                      <div className="h-4 w-px bg-border-ui" />
                      <span className="text-xs font-black text-foreground">إدارة النظام</span>
                    </div>

                    {loginFeedback && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold text-center flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{loginFeedback}</span>
                      </div>
                    )}

                    <form onSubmit={(e) => { e.preventDefault(); setLoginFeedback("تم الدخول بنجاح!"); }} className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-muted">الحساب الإداري</label>
                        <input
                          type="email"
                          dir="ltr"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg bg-canvas border border-border-ui text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary-500 font-mono"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-muted">رمز المرور السري</label>
                        <input
                          type={showPassword ? "text" : "password"}
                          dir="ltr"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg bg-canvas border border-border-ui text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary-500 font-mono"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-2 pt-2">
                        <button
                          type="submit"
                          className="col-span-4 h-10 bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white font-black text-xs rounded-lg shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>تسجيل الدخول</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setLoginFeedback("جاري قراءة مفتاح Passkey...")}
                          title="استخدام مفتاح أمان Passkey"
                          className="col-span-1 h-10 bg-surface-hover hover:bg-border-ui border border-border-ui text-primary-600 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                        >
                          <Fingerprint className="w-4 h-4" />
                        </button>
                      </div>
                    </form>

                    <div className="flex items-center justify-between text-[11px] text-muted pt-2 border-t border-border-ui/50">
                      <span>محمي بواسطة 2FA و WebAuthn</span>
                      <button type="button" className="hover:text-foreground font-bold">
                        الرئيسية
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Model Comparison Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <div
                onClick={() => { setActiveLoginConcept("linear"); setLoginFeedback(null); }}
                className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                  activeLoginConcept === "linear"
                    ? "border-primary-500 bg-primary-50/20 dark:bg-primary-950/20 ring-1 ring-primary-500"
                    : "border-border-ui bg-surface hover:bg-surface-hover"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-foreground">1. التبسيط المباشر (Linear)</span>
                  <Badge variant="primary">موصى به ⭐</Badge>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  أنقى تجربة وأسرعها. كرت واحد في منتصف الشاشة بدون تشتيت، يقدم خيار كلمة المرور والـ Passkey بانسجام تام.
                </p>
                <div className="text-[11px] font-bold text-primary-600 flex items-center gap-1 pt-1">
                  <span>انقر للمعاينة الحية</span>
                  <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
                </div>
              </div>

              <div
                onClick={() => { setActiveLoginConcept("stripe"); setLoginFeedback(null); }}
                className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                  activeLoginConcept === "stripe"
                    ? "border-primary-500 bg-primary-50/20 dark:bg-primary-950/20 ring-1 ring-primary-500"
                    : "border-border-ui bg-surface hover:bg-surface-hover"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-foreground">2. التبويب المنفصل (Stripe)</span>
                  <Badge variant="accent">متقدم</Badge>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  يفصل كلياً بين الدخول التقليدي وبين مفاتيح الأمان البيومترية بتبويب أنيق وسلس.
                </p>
                <div className="text-[11px] font-bold text-primary-600 flex items-center gap-1 pt-1">
                  <span>انقر للمعاينة الحية</span>
                  <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
                </div>
              </div>

              <div
                onClick={() => { setActiveLoginConcept("compact"); setLoginFeedback(null); }}
                className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                  activeLoginConcept === "compact"
                    ? "border-primary-500 bg-primary-50/20 dark:bg-primary-950/20 ring-1 ring-primary-500"
                    : "border-border-ui bg-surface hover:bg-surface-hover"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-foreground">3. الكرت المضغوط (Compact)</span>
                  <Badge variant="success">فائق الصغر</Badge>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  أصغر مساحة رأسية ممكنة مع دمج زر الـ Passkey بجانب زر تسجيل الدخول الرئيسي.
                </p>
                <div className="text-[11px] font-bold text-primary-600 flex items-center gap-1 pt-1">
                  <span>انقر للمعاينة الحية</span>
                  <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="logo" className="space-y-6">
          <SectionHeader
            title="1. الشعار الخطي المعتمد للهوية (Riwaq Official Identity & Wordmark)"
            description="الكلمة الكاملة «رِواق» بخط ثلث معماري دقيق بدون رموز أو أيقونات منفصلة، مع جميع الاستخدامات المعتمدة في النظام."
          />

          {/* Core Wordmark Variants */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-ui bg-surface p-8 text-center shadow-xs">
              <span className="text-[11px] font-bold text-muted px-2.5 py-1 rounded-full bg-surface-hover border border-border-ui mb-5">
                النمط الأساسي (Light Mode)
              </span>
              <RiwaqLogo size="lg" />
              <div className="mt-5 space-y-1">
                <p className="text-xs font-black text-foreground">الأزرق الملكي (Riwaq Royal Blue)</p>
                <p className="text-[11px] text-muted font-mono" dir="ltr">#2563EB · riwaq-wordmark.svg</p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-primary-900 bg-primary-950 p-8 text-center text-white shadow-xs">
              <span className="text-[11px] font-bold text-primary-200 px-2.5 py-1 rounded-full bg-primary-900/60 border border-primary-800 mb-5">
                النمط الداكن / الملكي (Dark Mode & Inverted)
              </span>
              <RiwaqLogo size="lg" inverse />
              <div className="mt-5 space-y-1">
                <p className="text-xs font-black text-white">الأبيض النقي (Pure White)</p>
                <p className="text-[11px] text-primary-300 font-mono" dir="ltr">#FFFFFF · riwaq-wordmark-inverse.svg</p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-ui bg-surface p-8 text-center shadow-xs">
              <span className="text-[11px] font-bold text-muted px-2.5 py-1 rounded-full bg-surface-hover border border-border-ui mb-5">
                النمط الأحادي والطباعة (Monochrome)
              </span>
              <img
                src="/brand/riwaq-wordmark-mono.svg"
                alt="رِواق أحادي"
                className="h-16 w-auto object-contain"
              />
              <div className="mt-5 space-y-1">
                <p className="text-xs font-black text-foreground">الأسود الحبري (Ink)</p>
                <p className="text-[11px] text-muted font-mono" dir="ltr">#0F172A · riwaq-wordmark-mono.svg</p>
              </div>
            </div>
          </div>

          {/* Extended Usages: With Tagline & Clean Light Mode Standard */}
          <div className="rounded-2xl border border-border-ui bg-surface p-6 space-y-4">
            <div>
              <span className="text-xs font-bold text-primary-600 bg-primary-50 dark:bg-primary-950/40 px-2.5 py-1 rounded-md border border-primary-200 dark:border-primary-800">
                الشعار المعتمد مع الشعار اللفظي (Approved Wordmark with Tagline)
              </span>
              <p className="text-xs text-muted mt-2">
                النمط الأساسي المعتمد حصرياً في الوضع الفاتح (Light Mode) عبر كامل أجزاء المنصة (الهيدر، الفوتر، صفحات الدخول، وبطاقات التثبيت): خط ثلث معماري مفرغ بلون أزرق ملكي صريح بدون أي إطارات أو بوكسات.
              </p>
            </div>
            <div className="p-8 rounded-xl bg-surface-hover/30 border border-border-ui flex items-center justify-center">
              <RiwaqLogo size="lg" showText />
            </div>
          </div>

          {/* Official Brand Identity Rules Callout */}
          <div className="rounded-2xl border border-border-ui bg-surface-hover/30 p-5 space-y-3">
            <h4 className="text-xs font-black text-foreground flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-600" />
              المعايير المعتمدة لهوية «رِواق»:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-muted">
              <div className="p-3.5 bg-surface rounded-xl border border-border-ui">
                <p className="font-bold text-foreground mb-1">النمط الأساسي المعتمد في الـ Light</p>
                <p className="text-[11px] leading-relaxed">
                  الكلمة الكاملة «رِواق» بالأزرق الملكي <span className="font-mono text-primary-600 font-bold">#2563EB</span> مفرغة تماماً، وهي الشعار الحصري المعتمد في كامل المنصة.
                </p>
              </div>
              <div className="p-3.5 bg-surface rounded-xl border border-border-ui">
                <p className="font-bold text-foreground mb-1">شعار حر بدون أي بوكس (No Icon Box)</p>
                <p className="text-[11px] leading-relaxed">
                  تم إلغاء وحذف أي أيقونات أو بوكسات مربعة أو حاويات ملونة؛ يظهر الشعار دائماً بانسيابيته المفتوحة.
                </p>
              </div>
              <div className="p-3.5 bg-surface rounded-xl border border-border-ui">
                <p className="font-bold text-foreground mb-1">منع الرموز التقليدية</p>
                <p className="text-[11px] leading-relaxed">
                  يُمنع دمج الشعار مع رموز التعليم المكررة مثل طواقي التخرج أو الكتب المفتوحة أو المصابيح.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="2. الشريط الإحصائي المدمج (MetricStrip)"
            description="بديل جدار الكروت (No Card Wall): مؤشرات واضحة تعتمد على الأرقام، الخطوط، والفواصل النظيفة."
          />
          <div className="space-y-6">
            <div className="rounded-xl border border-border-ui bg-surface p-4 sm:p-6">
              <h3 className="mb-2 text-sm font-bold text-muted">النمط القياسي على السطح الأبيض (Light / Dark Adaptive)</h3>
              <MetricStrip items={sampleMetrics} />
            </div>

            <div className="rounded-xl border border-primary-900 bg-primary-950 p-6 text-white sm:p-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <span className="text-xs font-black text-primary-300">سياق الأكاديمية الملكي</span>
                  <h3 className="text-lg font-black text-white">الملخص التنفيذي للأداء</h3>
                </div>
                <Badge variant="primary">مباشر</Badge>
              </div>
              <MetricStrip inverse items={sampleMetrics} />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="3. الأزرار والشارات (Buttons & Badges)"
            description="أنماط تفاعلية واضحة مع تركيز لوني وهدف نقر 44px كحد أدنى."
          />
          <div className="rounded-xl border border-border-ui bg-surface p-6 space-y-6">
            <div>
              <h4 className="mb-3 text-xs font-bold text-muted">حزم الأزرار المعتمدة:</h4>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">إجراء رئيسي (Primary)</Button>
                <Button variant="secondary">إجراء ثانوي (Secondary)</Button>
                <Button variant="outline">مفرغ (Outline)</Button>
                <Button variant="danger">حذف / خطر (Danger)</Button>
                <Button variant="ghost">شفاف (Ghost)</Button>
                <Button variant="primary" isLoading>جاري الحفظ...</Button>
              </div>
            </div>

            <div className="border-t border-border-ui pt-4">
              <h4 className="mb-3 text-xs font-bold text-muted">الشارات والتنبيهات المصغرة (Badges):</h4>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">افتراضي (Default)</Badge>
                <Badge variant="primary" dot>أزرق ملكي (Primary)</Badge>
                <Badge variant="secondary">رمادي (Secondary)</Badge>
                <Badge variant="accent" dot>مميز (Accent)</Badge>
                <Badge variant="success" dot>مكتمل (Success)</Badge>
                <Badge variant="warning" dot>قيد المراجعة (Warning)</Badge>
                <Badge variant="danger" dot>ملغي (Danger)</Badge>
                <Badge variant="info">معلومة (Info)</Badge>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="4. حقول الإدخال والنماذج (Form Controls)"
            description="حقول بنص 16px (text-base) تمنع زوم الموبايل، مع تباين داكن معتمد للأخطاء."
          />
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-border-ui bg-surface p-6 md:grid-cols-2">
            <Input
              label="اسم الطالب أو المشترك"
              placeholder="مثال: سارة العتيبي"
              value={demoText}
              onChange={(e) => setDemoText(e.target.value)}
              hint="يظهر هذا الاسم في الشهادات الرسمية."
            />
            <Input
              label="البريد الإلكتروني"
              type="email"
              placeholder="user@example.com"
              error="صيغة البريد الإلكتروني غير صحيحة"
              defaultValue="invalid-email"
            />
            <Select
              label="حالة الاشتراك"
              options={[
                { value: "active", label: "نشط ومفعل" },
                { value: "pending", label: "بانتظار الدفع" },
                { value: "expired", label: "منتهي الصلاحية" },
              ]}
              value={demoSelect}
              onChange={(e) => setDemoSelect(e.target.value)}
            />
            <Select
              label="الفرع الأكاديمي"
              options={[{ value: "1", label: "الرياض - المقر الرئيسي" }]}
              error="يرجى اختيار فرع أكاديمي صالح"
            />
            <div className="md:col-span-2">
              <Textarea
                label="ملاحظات وتفاصيل الدورة"
                placeholder="اكتب وصفاً مختصراً..."
                defaultValue="دورة احترافية مكثفة لتطوير مهارات الإدارة السحابية والذكاء الاصطناعي."
                hint="الحد الأقصى 500 حرف."
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="5. أشرطة التقدم والتقييمات (Progress & Ratings)"
            description="عرض دقيق للنسب المئوية وتقييمات الطلاب."
          />
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-border-ui bg-surface p-6 md:grid-cols-2">
            <div className="space-y-4">
              <ProgressBar value={75} label="إكمال المسار الأكاديمي (Primary)" color="primary" />
              <ProgressBar value={40} label="الدروس التطبيقية (Accent)" color="accent" />
              <ProgressBar value={100} label="تسليم الاختبار النهائي (Success)" color="success" />
            </div>
            <div className="flex flex-col justify-around space-y-4 border-r-0 md:border-r md:border-border-ui md:pr-6">
              <div>
                <p className="text-xs font-bold text-muted mb-1">تقييم الطلاب للمقرر:</p>
                <div className="flex items-center gap-3">
                  <StarRating value={4.8} />
                  <span className="text-sm font-bold text-foreground">4.8 من 5</span>
                </div>
              </div>
              <Alert variant="info" title="ملاحظة هامة">
                تم استيفاء جميع شروط الألوان والتباين وإمكانية الوصول وفق متطلبات WCAG AA.
              </Alert>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="6. غلاف الجداول التجاوبي (DataTableShell)"
            description="جداول بيانات مدمجة قابلة للتمرير بالكيبورد على الموبايل والشاشات الصغيرة دون تكسير الأعمدة."
          />
          <div className="rounded-xl border border-border-ui bg-surface overflow-hidden">
            <div className="p-4 border-b border-border-ui flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground">سجل أحدث الاشتراكات</h3>
                <p className="text-xs text-muted">عرض آخر 4 طلاب مسجلين في المنصة</p>
              </div>
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                <input
                  type="text"
                  placeholder="بحث سريع..."
                  className="rounded-lg border border-border-ui bg-surface py-1.5 pr-9 pl-3 text-xs font-bold placeholder:text-muted focus:border-primary-500 focus:outline-none"
                />
              </div>
            </div>
            <DataTableShell label="سجل أحدث الاشتراكات" minWidth="min-w-[700px]">
              <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-border-ui text-muted font-bold">
                  <th className="py-3 px-4">الطالب</th>
                  <th className="py-3 px-4">المقرر المسجل</th>
                  <th className="py-3 px-4">تاريخ الانضمام</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4 text-left">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui">
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">محمد عبد الله القحطاني</td>
                  <td className="py-3 px-4">الذكاء الاصطناعي وتوليد الأكواد</td>
                  <td className="py-3 px-4 text-muted">14 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="success" dot>نشط</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">فاطمة الزهراء</td>
                  <td className="py-3 px-4">تصميم واجهات SaaS المتقدمة</td>
                  <td className="py-3 px-4 text-muted">12 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="primary" dot>مكتمل</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">خالد بن سلطان</td>
                  <td className="py-3 px-4">أساسيات الأمن السيبراني</td>
                  <td className="py-3 px-4 text-muted">10 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="warning" dot>بانتظار الاختبار</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">نورة السبيعي</td>
                  <td className="py-3 px-4">إدارة المنتجات الرقمية</td>
                  <td className="py-3 px-4 text-muted">8 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="accent">تجريبي</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
              </tbody>
            </table>
          </DataTableShell>
          <div className="p-4 border-t border-border-ui">
            <PaginationBar
              meta={{ page: currentPage, limit: 10, total: 100 }}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </div>
        </div>
      </section>
      </main>

      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="نافذة حوار منبثقة تفاعلية (Modal)"
        description="هذه نافذة حوار معتمدة تم اختبار مصيدة التركيز (Focus Trap) واستعادة التركيز وإغلاق Escape بنجاح."
        footer={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
            <Button variant="primary" onClick={() => { setIsModalOpen(false); setIsConfirmOpen(true); }}>تأكيد المتابعة</Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-muted">
            يمكنك الضغط على زر <kbd className="rounded border border-border-ui bg-surface-hover px-1.5 py-0.5 text-xs font-mono">Tab</kbd> أو <kbd className="rounded border border-border-ui bg-surface-hover px-1.5 py-0.5 text-xs font-mono">Shift + Tab</kbd> للتأكد من حبس التركيز داخل هذه النافذة وعدم تسربه للخلفية.
          </p>
          <Input label="اسم التحديث" placeholder="اكتب عنواناً..." defaultValue="تحديث المرحلة الأولى" />
        </div>
      </Modal>

      <ConfirmDialog
        open={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => setIsConfirmOpen(false)}
        title="تأكيد اعتماد التحديثات"
        description="هل أنت متأكد من رغبتك في اعتماد هذه التحديثات والانتقال إلى المرحلة التالية؟"
        confirmText="نعم، اعتمد"
        cancelText="تراجع"
      />
    </div>
  );
}
