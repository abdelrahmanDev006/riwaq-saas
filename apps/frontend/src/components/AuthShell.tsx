"use client";

import Link from "next/link";
import PolicyLinks from "@/components/policies/PolicyLinks";
import { Check, GraduationCap, ShieldCheck, Wallet } from "lucide-react";
import RiwaqLogo from "@/components/RiwaqLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

const defaultHighlights = [
  {
    icon: ShieldCheck,
    title: "حماية مشددة للمحاضرات",
    desc: "علامة مائية متحركة ببيانات الطالب مع التحقق من صلاحية وصوله للمحتوى.",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا عمولات",
    desc: "يحوّل الطالب إلى بيانات الدفع التي تحددها ويرفع إيصالاً لمراجعتك قبل تفعيل المحتوى.",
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
      className="min-h-screen bg-background text-foreground font-sans relative flex items-center justify-center p-4 sm:p-6 lg:p-10 selection:bg-primary-500/20 overflow-hidden"
      dir="rtl"
    >
      {/* Ambient background glow for depth in dark mode */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[550px] bg-primary-600/5 dark:bg-primary-600/10 rounded-full blur-[140px] pointer-events-none -z-0" />

      {/* Top right theme toggle */}
      <div className="absolute top-6 end-6 z-20">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-5xl mx-auto bg-surface border border-border-ui dark:border-white/[0.08] rounded-3xl shadow-xl shadow-secondary-900/5 dark:shadow-2xl dark:shadow-black/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch relative z-10">
        {/* Brand Proof Column (Desktop Only) */}
        <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-primary-50/70 via-slate-50/50 to-primary-100/30 dark:from-primary-950/40 dark:via-surface-hover/50 dark:to-surface border-e border-border-ui dark:border-border-ui/80 p-8 sm:p-10 flex-col justify-between relative overflow-hidden">
          {/* Subtle Ambient Glow inside Brand Column */}
          <div className="absolute top-0 end-0 w-64 h-64 bg-primary-500/10 rounded-full blur-3xl pointer-events-none -z-0" />

          <div className="space-y-8 relative z-10">
            <Link href="/" className="inline-flex items-center gap-3" aria-label="رِواق - الصفحة الرئيسية">
              <RiwaqLogo showText size="lg" />
            </Link>

            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight text-foreground text-balance">
                {asideTitle || "صرحك التعليمي المستقل جاهز للانطلاق"}
              </h2>
              <p className="text-sm text-muted dark:text-zinc-400 font-medium leading-relaxed text-pretty">
                {asideDescription ||
                  "انشر دوراتك، أدر طلابك، واستقبل كامل أرباحك في محفظتك مباشرة بدون أي عمولات مقتطعة."}
              </p>
            </div>

            <ul className="space-y-4 pt-2">
              {defaultHighlights.map((h, idx) => (
                <li key={idx} className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-500/15 border border-primary-200 dark:border-primary-500/30 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0 shadow-xs">
                    <h.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-foreground">{h.title}</p>
                    <p className="text-xs text-muted dark:text-zinc-400 font-medium leading-relaxed mt-0.5">
                      {h.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-8 border-t border-border-ui dark:border-border-ui/80 flex flex-wrap items-center gap-y-2 gap-x-4 text-xs font-bold text-muted dark:text-zinc-400 relative z-10">
            {proofItems && proofItems.length > 0 ? (
              proofItems.map((item, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </span>
              ))
            ) : (
              <>
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>7 أيام تجربة مجانية</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>بدون بطاقة بنكية</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>تذاكر دعم داخل الحساب</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-10 lg:p-12 bg-surface">
          <div className="w-full max-w-md mx-auto">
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
            <PolicyLinks className="mt-6 justify-center text-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}
