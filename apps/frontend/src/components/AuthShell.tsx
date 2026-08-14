"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, ShieldCheck, Sparkles, Wallet, GraduationCap } from "lucide-react";
import Reveal from "@/components/Reveal";

const highlights = [
  {
    icon: ShieldCheck,
    title: "حماية صارمة للمحتوى",
    desc: "فيديوهات محمية وعلامة مائية لتظل دوراتك حصرية.",
  },
  {
    icon: Wallet,
    title: "دفع مباشر بلا عمولات",
    desc: "فودافون كاش وإنستا باي مع موافقات بنقرة واحدة.",
  },
  {
    icon: GraduationCap,
    title: "لوحة إدارة متكاملة",
    desc: "كورسات وطلاب وتقارير في نظام واحد أنيق.",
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
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)] pointer-events-none"></div>
      <div className="absolute -top-32 -start-32 w-[500px] h-[400px] bg-gradient-to-b from-primary-500/15 to-transparent blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-0 -end-32 w-[450px] h-[350px] bg-gradient-to-t from-secondary-500/10 to-transparent blur-[110px] pointer-events-none"></div>

      <div className="relative max-w-6xl mx-auto px-5 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center min-h-[100svh]">
        {/* Brand / marketing side */}
        <div className="hidden lg:flex flex-col justify-center">
          <Reveal>
            <Link href="/" className="flex items-center gap-3 group w-fit">
              <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-primary-300 group-hover:scale-105 transition-transform shadow-md">
                <Image src="/logo.jpg" alt="منصة رِواق التعليمية" fill className="object-cover" />
              </div>
              <span className="text-xl font-black tracking-tight">منصة رِواق التعليمية</span>
            </Link>
          </Reveal>

          <Reveal delay={120}>
            <h2 className="mt-8 text-4xl xl:text-5xl font-black leading-[1.15] tracking-tight text-balance">
              أكاديميتك الخاصة
              <span className="block text-gradient-vibrant py-1">على الإنترنت في دقائق</span>
            </h2>
          </Reveal>

          <Reveal delay={240}>
            <ul className="mt-9 space-y-5">
              {highlights.map((p) => (
                <li key={p.title} className="flex items-start gap-4">
                  <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-100 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                    <p.icon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-black text-base">{p.title}</p>
                    <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">{p.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={340}>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-bold text-muted">
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-secondary-600 dark:text-secondary-400" /> تجربة مجانية 7 أيام
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-secondary-600 dark:text-secondary-400" /> بدون بطاقة ائتمان
              </span>
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400" /> دعم فني 24/7
              </span>
            </div>
          </Reveal>
        </div>

        {/* Form side */}
        <div className="relative">
          <Reveal delay={150} direction="left">
            <div className="glass-panel border border-border-ui rounded-3xl p-7 md:p-10 shadow-2xl shadow-primary-600/10">
              <div className="mb-8 text-center">
                <div className="lg:hidden flex items-center justify-center gap-2.5 mb-6">
                  <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-primary-300 shadow-md">
                    <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
                  </div>
                </div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight">{title}</h1>
                <p className="mt-2.5 text-sm text-muted font-medium leading-relaxed">{subtitle}</p>
              </div>
              {children}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}