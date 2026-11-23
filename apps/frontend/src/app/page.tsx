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
import { ArrowLeft } from "lucide-react";
import {
  MarketingHeader,
  MarketingFooter,
  MarketingHero,
  TrustStrip,
  FeatureRows,
  HowItWorks,
  TeacherProof,
  MarketingFaq,
  PricingMatrix,
  TopTeacherItem,
} from "@/components/marketing";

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
      <section id="pricing" aria-labelledby="pricing-title" className="py-20 border-b border-border-ui bg-surface-hover/20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <h2 id="pricing-title" className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
              الباقات والأسعار
            </h2>
            <p className="text-base text-muted font-medium leading-relaxed text-pretty">
              ابدأ بتجربة مجانية لمدة 7 أيام بمزايا ألترا، وبعدها اختار الباقة المناسبة لأكاديميتك.
            </p>
          </div>

          <PricingMatrix
            billingCycle={billingCycle}
            onBillingCycleChange={setBillingCycle}
          />
        </div>
      </section>

      {/* 10. FAQ */}
      <MarketingFaq />

      {/* 11. CALL TO ACTION BANNER */}
      <section className="px-5 py-20 border-b border-border-ui bg-surface">
        <Reveal>
          <div className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-r from-primary-600 via-primary-700 to-primary-800 px-8 py-14 md:px-16 md:py-16 text-center text-white shadow-xl shadow-primary-600/20 relative overflow-hidden">
            <div className="max-w-2xl mx-auto space-y-6">
              <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white text-balance leading-tight">
                جاهز تبدأ أكاديميتك؟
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
                  href="#pricing"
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
