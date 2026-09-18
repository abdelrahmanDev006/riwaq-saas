"use client";

import Link from "next/link";
import { Check, GraduationCap, ShieldCheck, Wallet } from "lucide-react";
import RiwaqLogo from "@/components/RiwaqLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

const defaultHighlights = [
  {
    icon: ShieldCheck,
    title: "حماية مشددة للمحاضرات",
    desc: "مشغل فيديو آمن وعلامة مائية ديناميكية لمنع تصوير الشاشة والتسريب.",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا عمولات",
    desc: "استقبل أموالك عبر فودافون كاش وإنستا باي بنقرة واحدة بدون أي نسبة مقتطعة.",
  },
  {
    icon: GraduationCap,
    title: "صرح تعليمي متكامل",
    desc: "كورسات، طلاب، اختبارات، وتقارير في منصة واحدة تعمل باسمك.",
  },
];

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  asideTitle?: string;
  asideDescription?: string;
  proofItems?: string[];
}

export default function AuthShell({
  title,
  subtitle,
  children,
  asideTitle,
  asideDescription,
  proofItems,
}: AuthShellProps) {
  return (
    <div
      className="min-h-screen bg-background text-foreground font-sans relative flex items-center justify-center p-4 sm:p-6 lg:p-10 selection:bg-primary-500/20"
      dir="rtl"
    >
      {/* Top right theme toggle */}
      <div className="absolute top-6 end-6 z-20">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Brand Proof Column (Desktop Only) */}
        <div className="hidden lg:flex lg:col-span-5 bg-primary-950 text-white rounded-2xl p-10 flex-col justify-between shadow-lg">
          <div className="space-y-8">
            <Link href="/" className="inline-flex items-center gap-3" aria-label="رِواق - الصفحة الرئيسية">
              <RiwaqLogo showText size="lg" />
            </Link>

            <div className="space-y-3">
              <h2 className="text-3xl font-black leading-tight tracking-tight text-white text-balance">
                {asideTitle || "صرحك التعليمي المستقل جاهز للانطلاق"}
              </h2>
              <p className="text-sm text-primary-200 font-medium leading-relaxed text-pretty">
                {asideDescription ||
                  "انشر دوراتك، أدر طلابك، واستقبل كامل أرباحك في محفظتك مباشرة بدون أي عمولات مقتطعة."}
              </p>
            </div>

            <ul className="space-y-4 pt-2">
              {defaultHighlights.map((h, idx) => (
                <li key={idx} className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-primary-900/80 border border-primary-500/30 text-primary-300 flex items-center justify-center shrink-0">
                    <h.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-black text-sm text-white">{h.title}</p>
                    <p className="text-xs text-primary-200/80 font-medium leading-relaxed mt-0.5">
                      {h.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-8 border-t border-primary-900/80 flex flex-wrap items-center gap-y-2 gap-x-4 text-xs font-bold text-primary-300">
            {proofItems && proofItems.length > 0 ? (
              proofItems.map((item, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </span>
              ))
            ) : (
              <>
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>7 أيام تجربة مجانية</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>بدون بطاقة بنكية</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>دعم فني 24/7</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="w-full max-w-xl mx-auto bg-surface border border-border-ui rounded-2xl p-6 sm:p-10 shadow-xs">
            <div className="mb-8 text-center">
              <div className="lg:hidden flex items-center justify-center mb-6">
                <Link href="/" aria-label="رِواق - الصفحة الرئيسية">
                  <RiwaqLogo showText size="md" />
                </Link>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {title}
              </h1>
              <p className="mt-2 text-sm text-muted font-medium leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
