"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import api, { clearLocalSession } from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import Reveal from "@/components/Reveal";
import {
  ArrowLeft,
  Check,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import {
  MarketingHeader,
  MarketingFooter,
  MarketingHero,
  TrustStrip,
  FeatureRows,
  HowItWorks,
  TeacherProof,
  Testimonials,
  MarketingFaq,
  PricingMatrix,
  TopTeacherItem,
} from "@/components/marketing";

const plans = [
  {
    name: "التجربة المجانية",
    price: "0",
    period: "7 أيام مجانية كاملة",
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
    featured: false,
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
    cta: "اشترك في الأساسية",
    href: "/register?plan=BASIC",
    featured: false,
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
    cta: "اختر الباقة الاحترافية",
    href: "/register?plan=PRO",
    featured: true,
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
    featured: false,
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
    cta: "تواصل لطلب منصتك الخاصة",
    href: "https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9",
    featured: false,
    badge: "خدمة مخصصة",
  },
];

export default function SaaSLandingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // User session state
  const [currentUser, setCurrentUser] = useState<{
    firstName: string;
    role: string;
    subdomain?: string | null;
    avatarUrl?: string | null;
    email?: string;
  } | null>(null);

  // Top Rated Teachers Showcase State
  const [topTeachers, setTopTeachers] = useState<TopTeacherItem[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);

  useEffect(() => {
    // Only Teachers / Tenant Admins have a dashboard on the public SaaS landing page.
    api.get("/auth/me")
      .then((res) => {
        if (res.data?.user) {
          const user = res.data.user;
          // Students and Super Admins should not see a teacher dashboard on the public landing page
          if (user.role !== "TENANT_ADMIN" && user.role !== "INSTRUCTOR") {
            setCurrentUser(null);
            return;
          }
          setCurrentUser(user);
          if (user.subdomain) {
            localStorage.setItem("riwaq_subdomain", user.subdomain);
          }
          if (user.role) {
            localStorage.setItem("riwaq_role", user.role);
          }
          if (user.firstName) {
            localStorage.setItem("riwaq_name", user.firstName);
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
    return getTenantUrl(currentUser.subdomain, "/");
  };

  const getDashboardUrl = () => {
    if (!currentUser?.subdomain) return "/dashboard";
    return getTenantUrl(currentUser.subdomain, "/dashboard");
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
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
      {/* 1. TOP NAVBAR */}
      <MarketingHeader
        currentUser={currentUser}
        mobileOpen={mobileOpen}
        userDropdownOpen={userDropdownOpen}
        onToggleMobile={() => setMobileOpen(!mobileOpen)}
        onToggleUser={() => setUserDropdownOpen(!userDropdownOpen)}
        onLogout={handleLogout}
        academyUrl={getAcademyUrl()}
        dashboardUrl={getDashboardUrl()}
      />

      {/* 2. HERO */}
      <MarketingHero />

      {/* 3. TRUST STRIP */}
      <TrustStrip />

      {/* 4. FEATURE ROWS */}
      <FeatureRows />

      {/* 5. HOW IT WORKS */}
      <HowItWorks />

      {/* 6. TOP TEACHERS SHOWCASE */}
      <TeacherProof teachers={topTeachers} loading={loadingTeachers} />

      {/* 7. INTERACTIVE ROI SIMULATOR */}
      <section id="simulator" className="py-20 border-b border-border-ui bg-surface scroll-mt-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-5">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
              حاسبة النمو والأرباح
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
              كم ستوفر وتربح مع رِواق شهرياً؟
            </h2>
            <p className="text-base text-muted font-medium leading-relaxed text-pretty">
              قارن بين رِواق (0% عمولة) والمنصات والسناتر التقليدية التي تقتطع نسبة من كل طالب.
            </p>
          </div>

          <div className="bg-surface-hover/30 p-5 sm:p-8 md:p-10 rounded-2xl border border-border-ui shadow-sm">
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
                    <span className="text-base font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/50 px-3.5 py-1 rounded-xl border border-primary-500/20 font-mono">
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
                    <span className="text-base font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/50 px-3.5 py-1 rounded-xl border border-primary-500/20 font-mono">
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
                    <span className="text-xs font-black text-danger-600 dark:text-danger-400 font-mono">
                      {commissionRate}%
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[15, 20, 25, 30].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setCommissionRate(rate)}
                        className={`py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          commissionRate === rate
                            ? "bg-danger-600 text-white shadow-xs"
                            : "bg-surface border border-border-ui text-muted hover:text-foreground"
                        }`}
                      >
                        {rate}% عمولة
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-surface border border-border-ui text-xs font-medium text-foreground flex items-start gap-3">
                  <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    مع رِواق، تستقبل <strong className="font-bold text-emerald-600">100% من مبيعاتك مباشرة في محفظتك</strong> (إنستا باي، فودافون كاش) مقابل اشتراك شهري ثابت وبدون أي نسبة مقتطعة من أرباحك.
                  </p>
                </div>
              </div>

              {/* Results Card */}
              <div className="lg:col-span-5 rounded-2xl bg-secondary-900 text-white p-7 md:p-8 shadow-lg space-y-6">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary-300">
                    إجمالي مبيعاتك الشهرية الكلية
                  </span>
                  <p className="text-3xl md:text-4xl font-black mt-1 text-white font-mono">
                    {monthlyGross.toLocaleString("en-US")}{" "}
                    <span className="text-sm font-bold text-white/70">ج.م</span>
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-white/15 text-xs">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                    <div className="flex justify-between text-white/70">
                      <span>مع المنصات التقليدية ({commissionRate}% عمولة):</span>
                      <span className="font-mono font-bold text-danger-400">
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
                  href={`/register?plan=${studentCount <= 150 ? "BASIC" : studentCount <= 500 ? "PRO" : "ULTRA"}`}
                  className="block w-full text-center py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-xs transition-colors"
                >
                  ابدأ تجربتك المجانية واحتفظ بكامل أرباحك
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. PRICING SECTION */}
      <section id="pricing" className="py-20 border-b border-border-ui bg-surface-hover/20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
              باقات الاشتراك
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
              استثمار بسيط، وعوائد غير محدودة
            </h2>
            <p className="text-base text-muted font-medium leading-relaxed text-pretty">
              اختر الخطة المناسبة لحجم أكاديميتك الحالية، ورَقّ حسابك في أي وقت مع نمو طلابك.
            </p>
          </div>

          <PricingMatrix
            plans={plans.filter((p) => p.name === "الباقة الأساسية" || p.name === "الباقة الاحترافية (PRO)" || p.name === "باقة ULTRA")}
            billingCycle={billingCycle}
            onBillingCycleChange={setBillingCycle}
            compact
          />
        </div>
      </section>

      {/* 9. TESTIMONIALS */}
      <Testimonials />

      {/* 10. FAQ */}
      <MarketingFaq />

      {/* 11. CALL TO ACTION BANNER */}
      <section className="px-5 py-20 border-b border-border-ui bg-surface">
        <Reveal>
          <div className="max-w-6xl mx-auto rounded-3xl bg-secondary-900 px-8 py-14 md:px-16 md:py-16 text-center text-white shadow-xl">
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-primary-300" />
                <span>انضم اليوم لأكثر من 300 أكاديمية ناجحة</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white text-balance">
                جاهز لبناء أكاديميتك ومضاعفة أرباحك؟
              </h2>
              <p className="text-sm md:text-base text-white/80 font-medium leading-relaxed max-w-xl mx-auto">
                ابدأ الآن تجربتك المجانية لمدة 7 أيام بكامل الصلاحيات وبدون الحاجة لبطاقة بنكية.
              </p>
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-8 py-3.5 text-sm font-black text-white shadow-xs transition-colors"
                >
                  <span>ابدأ تجربتك المجانية</span>
                  <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
                </Link>
                <Link
                  href="/pricing"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 hover:bg-white/10 px-8 py-3.5 text-sm font-bold text-white transition-colors"
                >
                  <span>استكشف كافة الباقات</span>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 12. FOOTER */}
      <MarketingFooter />
    </div>
  );
}
