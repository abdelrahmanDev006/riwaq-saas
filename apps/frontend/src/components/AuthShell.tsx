"use client";

import Link from "next/link";
import { Check, ShieldCheck, Sparkles, Wallet, GraduationCap } from "lucide-react";
import Reveal from "@/components/Reveal";
import RiwaqLogo from "@/components/RiwaqLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

const highlights = [
  {
    icon: ShieldCheck,
    title: "حماية مشددة للمحاضرات",
    desc: "مشغل فيديو آمن وعلامة مائية ذكية لحماية محتواك الحصري.",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا عمولات",
    desc: "استقبل أموالك عبر فودافون كاش وإنستا باي بنقرة واحدة.",
  },
  {
    icon: GraduationCap,
    title: "صرح تعليمي متكامل",
    desc: "كورسات، طلاب، اختبارات، وتقارير في لوحة تحكم واحدة.",
  },
];

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export default function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans relative overflow-hidden selection:bg-primary-500/30" dir="rtl">
      {/* Background patterns */}
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)] pointer-events-none"></div>
      <div className="absolute -top-32 -start-32 w-[550px] h-[400px] bg-gradient-to-b from-primary-500/15 via-accent-500/10 to-transparent blur-[130px] pointer-events-none"></div>
      <div className="absolute bottom-0 -end-32 w-[500px] h-[350px] bg-gradient-to-t from-primary-500/10 to-transparent blur-[120px] pointer-events-none"></div>

      {/* Top right theme toggle */}
      <div className="absolute top-6 end-6 z-20">
        <ThemeToggle />
      </div>

      <div className="relative max-w-7xl mx-auto px-5 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center min-h-[100svh]">
        {/* Brand Side */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-8">
          <Reveal>
            <Link href="/" className="inline-flex items-center gap-3 group w-fit">
              <RiwaqLogo showText size="lg" />
            </Link>
          </Reveal>

          <Reveal delay={120}>
            <h2 className="text-4xl xl:text-5xl font-black leading-[1.18] tracking-tight text-foreground text-balance">
              صرحك التعليمي المستقل
              <span className="block text-gradient-vibrant py-1">جاهز للانطلاق في دقائق</span>
            </h2>
          </Reveal>

          <Reveal delay={240}>
            <ul className="space-y-5">
              {highlights.map((p) => (
                <li key={p.title} className="flex items-start gap-4">
                  <span className="mt-0.5 w-12 h-12 shrink-0 rounded-2xl border border-primary-500/20 bg-primary-50/80 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 flex items-center justify-center icon-bounce shadow-sm">
                    <p.icon className="w-6 h-6" />
                  </span>
                  <div>
                    <p className="font-black text-base text-foreground">{p.title}</p>
                    <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">{p.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={340}>
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-bold text-muted">
              <span className="flex items-center gap-1.5 text-foreground">
                <Check className="w-4 h-4 text-accent-600 dark:text-accent-400" /> تجربة مجانية 7 أيام
              </span>
              <span className="flex items-center gap-1.5 text-foreground">
                <Check className="w-4 h-4 text-accent-600 dark:text-accent-400" /> بدون بطاقة بنكية
              </span>
              <span className="flex items-center gap-1.5 text-foreground">
                <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400" /> دعم فني متواصل 24/7
              </span>
            </div>
          </Reveal>
        </div>

        {/* Form Container Side */}
        <div className="lg:col-span-6 relative">
          <Reveal delay={150} direction="left">
            <div className="glass-panel border border-border-ui rounded-3xl p-7 sm:p-10 md:p-12 shadow-2xl shadow-primary-800/10 relative overflow-hidden">
              <div className="mb-8 text-center">
                <div className="lg:hidden flex items-center justify-center mb-6">
                  <RiwaqLogo showText size="md" />
                </div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground">{title}</h1>
                <p className="mt-2 text-sm text-muted font-medium leading-relaxed">{subtitle}</p>
              </div>
              {children}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}