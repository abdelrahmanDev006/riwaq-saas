"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import api, { clearLocalSession } from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import { resolveStorageUrl } from "@/lib/storage";
import { getPlatformJsonLd } from "@/lib/platformJsonLd";
import { safeJsonLd } from "@/lib/jsonLd";
import { getRootDomain } from "@/lib/tenantUrl";
import Reveal from "@/components/Reveal";
import {
  ArrowLeft,
  Sparkles,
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
    desc: "تجربة بمزايا ULTRA لمدة 7 أيام؛ تنتهي المزايا عند الموعد المحدد.",
    features: [
      "حتى 20 دورة خلال التجربة",
      "حتى 1000 طالب خلال التجربة",
      "نطاق فرعي رسمي لأكاديميتك (subdomain)",
      "مشغل فيديو محمي بعلامة مائية باسم ورقم الطالب",
      "استقبال وتأكيد إيصالات التحويل (محفظة إلكترونية وإنستا باي)",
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
    priceMonthly: "1,499",
    priceYearly: "14,990",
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


  const siteUrl = `https://${getRootDomain()}`;
  const platformJsonLd = getPlatformJsonLd(siteUrl);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/20 overflow-x-hidden" dir="rtl">
      {/* Schema.org Structured Data for Google Search Indexing */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(platformJsonLd) }}
      />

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
        resolveAvatarSrc={resolveStorageUrl}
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
          <div className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-r from-primary-600 via-primary-700 to-primary-800 px-8 py-14 md:px-16 md:py-16 text-center text-white shadow-xl shadow-primary-600/20 relative overflow-hidden">
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-xs font-bold shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>ابدأ بإعداد أكاديميتك التعليمية</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white text-balance leading-tight">
                جاهز لبناء أكاديميتك ومضاعفة أرباحك؟
              </h2>
              <p className="text-sm md:text-base text-white/90 font-medium leading-relaxed max-w-xl mx-auto">
                ابدأ الآن تجربتك المجانية لمدة 7 أيام بمزايا ULTRA حتى 20 دورة و1000 طالب. تنتهي المزايا عند الموعد المحدد، دون الحاجة لبطاقة بنكية.
              </p>
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  href="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-white/95 text-primary-900 px-8 py-4 text-sm font-black shadow-md hover:scale-[1.01] active:scale-[0.98] transition-all"
                >
                  <span>ابدأ تجربتك المجانية</span>
                  <ArrowLeft className="w-4 h-4 rtl:rotate-0 text-primary-700" />
                </Link>
                <Link
                  href="/pricing"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/30 hover:bg-white/10 px-8 py-4 text-sm font-bold text-white transition-colors"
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
