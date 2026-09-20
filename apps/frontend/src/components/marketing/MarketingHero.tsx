import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Maximize2,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Volume2,
  Wallet,
} from "lucide-react";

export function MarketingHero() {
  return (
    <section className="relative overflow-hidden border-b border-border-ui bg-gradient-to-b from-surface via-surface to-surface-hover/30 py-12 sm:py-20">
      {/* Soft radiant ambient glow */}
      <div className="absolute top-0 start-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-primary-100/40 dark:from-primary-500/10 via-transparent to-transparent pointer-events-none -z-10 rounded-full blur-3xl opacity-60"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Text & CTAs Column */}
          <div className="lg:col-span-6 space-y-6 sm:space-y-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary-200/80 dark:border-primary-800/60 bg-primary-50/80 dark:bg-primary-950/50 text-primary-700 dark:text-primary-300 text-xs font-bold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
              <span>الجيل الجديد لإدارة الأكاديميات الذكية • 0% عمولة</span>
            </div>

            <div className="space-y-3.5">
              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-black tracking-tight text-foreground text-balance leading-[1.2]">
                منصتك التعليمية المستقلة،
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-primary-600 via-primary-700 to-indigo-600 dark:from-sky-400 dark:via-blue-300 dark:to-indigo-300 mt-1 sm:mt-2">
                  باسمك وهويتك وعوائدك الكاملة
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted font-medium leading-relaxed max-w-xl text-pretty">
                انشر دوراتك بحماية متقدمة ضد التسريب وتصوير الشاشة، وأدر مبيعاتك وطلابك، واستقبل أموالك فوراً عبر إنستا باي والمحفظة الإلكترونية مباشرة في محفظتك دون أي اقتطاع.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl gradient-primary hover:gradient-primary-hover px-7 py-4 text-base font-black text-white shadow-lg shadow-primary-600/25 active:scale-[0.98] transition-all group"
              >
                <span>ابدأ تجربتك المجانية (7 أيام)</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0 group-hover:-translate-x-0.5 transition-transform" />
              </Link>

              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover px-6 py-4 text-base font-bold text-foreground transition-colors shadow-2xs"
              >
                <Play className="w-4 h-4 text-primary-600 dark:text-primary-400 fill-primary-100 dark:fill-primary-950/80" />
                <span>شاهد كيف تعمل</span>
              </a>
            </div>

            {/* Micro Trust Points */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-bold text-muted">
              <div className="inline-flex items-center gap-1.5 text-foreground bg-surface border border-border-ui px-3 py-1.5 rounded-full shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>بدون بطاقة بنكية للبدء</span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-foreground bg-surface border border-border-ui px-3 py-1.5 rounded-full shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>جاهزة في 60 ثانية</span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-foreground bg-surface border border-border-ui px-3 py-1.5 rounded-full shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>دعم فني متواصل 24/7</span>
              </div>
            </div>
          </div>

          {/* Product Preview Mockup Column */}
          <div className="lg:col-span-6">
            <div className="relative">
              {/* Subtle ambient halo */}
              <div className="absolute -inset-1 bg-gradient-to-r from-primary-500/10 via-indigo-500/10 to-emerald-500/10 dark:from-primary-500/5 dark:via-indigo-500/5 dark:to-emerald-500/5 rounded-3xl blur-lg opacity-70 -z-10"></div>

              <div className="rounded-2xl sm:rounded-3xl border border-border-ui bg-surface shadow-2xl shadow-secondary-900/5 dark:shadow-black/50 overflow-hidden">
                {/* Mockup Top Browser Bar (Strictly LTR for authentic browser look) */}
                <div dir="ltr" className="flex items-center justify-between border-b border-border-ui px-4 py-2.5 bg-surface-hover/70">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-[#E0443E]/40"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-[#DEA123]/40"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-[#1AAB29]/40"></span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-mono text-muted bg-surface px-3 sm:px-4 py-1 rounded-full border border-border-ui shadow-2xs whitespace-nowrap">
                    <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-primary-600 dark:text-primary-400 font-bold">physics</span>
                    <span className="text-foreground font-semibold">.riwaq-academy.org</span>
                    <span className="text-muted/60">/dashboard</span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-2.5 py-0.5 rounded-full border border-primary-200/60 dark:border-primary-800/60 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>متصل الآن</span>
                  </div>
                </div>

                {/* Mockup Dashboard Content */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  {/* Academy Context Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-border-ui">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-primary-600 text-white font-black text-xs flex items-center justify-center shadow-2xs">
                        ر
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs sm:text-sm font-black text-foreground">أكاديمية رِواق للعلوم</p>
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border border-primary-200/50 dark:border-primary-800/50">
                            موثق
                          </span>
                        </div>
                        <p className="text-[10px] text-muted font-medium">أ/ محمد إبراهيم • لوحة التحكم والمبيعات</p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span>0% عمولة مفعلة</span>
                    </span>
                  </div>

                  {/* High-Impact Stat Cards */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                    <div className="p-2.5 rounded-xl bg-surface-hover/50 border border-border-ui space-y-1">
                      <div className="flex items-center justify-between text-muted">
                        <span className="text-[10px] sm:text-[11px] font-bold">صافي المبيعات</span>
                        <Wallet className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                      </div>
                      <p className="text-sm sm:text-base font-black text-foreground font-mono">
                        48,500 <span className="text-[9px] font-sans text-muted">ج.م</span>
                      </p>
                      <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <TrendingUp className="w-3 h-3" /> +28.4% نمو
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-surface-hover/50 border border-border-ui space-y-1">
                      <div className="flex items-center justify-between text-muted">
                        <span className="text-[10px] sm:text-[11px] font-bold">الطلاب النشطون</span>
                        <Users className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                      </div>
                      <p className="text-sm sm:text-base font-black text-foreground font-mono">
                        1,420 <span className="text-[9px] font-sans text-muted">طالب</span>
                      </p>
                      <span className="text-[9px] sm:text-[10px] font-bold text-primary-600 dark:text-primary-400 font-sans">
                        0% عمولة للمنصة
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-surface-hover/50 border border-border-ui space-y-1">
                      <div className="flex items-center justify-between text-muted">
                        <span className="text-[10px] sm:text-[11px] font-bold">حماية الفيديو</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <p className="text-sm sm:text-base font-black text-foreground">
                        100% <span className="text-[9px] font-sans text-muted font-normal">مشفر</span>
                      </p>
                      <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        علامة مائية نشطة
                      </span>
                    </div>
                  </div>

                  {/* Course Video Player & Anti-Piracy Showcase */}
                  <div className="rounded-xl border border-border-ui bg-surface-hover/30 p-2.5 sm:p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-foreground flex items-center gap-1.5">
                        <Play className="w-3 h-3 text-primary-600 dark:text-primary-400 fill-primary-600 dark:fill-primary-400" />
                        مشغل الفيديو المؤمن (DRM + Watermark):
                      </span>
                      <span className="text-[10px] font-bold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-2 py-0.5 rounded border border-primary-200/50 dark:border-primary-800/60">
                        1080p Ultra HD
                      </span>
                    </div>

                    {/* Rich Lecture Video Canvas */}
                    <div className="relative h-32 sm:h-36 rounded-lg bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 overflow-hidden flex flex-col justify-between p-2.5 sm:p-3 text-white">
                      {/* Video Title Header */}
                      <div className="flex justify-between items-center text-[10px] text-white/90 font-bold z-10">
                        <span className="truncate max-w-[200px]">الوحدة 03: دوائر التيار الكهربي المتردد</span>
                        <span className="text-emerald-400 font-mono text-[9px] bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
                          ● حماية نشطة
                        </span>
                      </div>

                      {/* Play Button & Dynamic Moving Watermark */}
                      <div className="relative flex items-center justify-center my-auto">
                        {/* Dynamic Anti-Leak Watermark Tag (Moves across player) */}
                        <div className="absolute -top-1 start-2 bg-white/15 border border-white/20 text-white/90 text-[9px] px-2 py-0.5 rounded font-mono font-bold select-none z-10 shadow-xs flex items-center gap-1">
                          <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
                          <span>STU-8492 • 0102644xxxx</span>
                        </div>

                        <div className="w-10 h-10 rounded-full gradient-primary text-white flex items-center justify-center shadow-lg shadow-primary-500/40 z-10 hover:scale-105 transition-transform">
                          <Play className="w-4 h-4 fill-current ms-0.5" />
                        </div>
                      </div>

                      {/* Player Timeline & Controls Bar */}
                      <div className="space-y-1 z-10">
                        <div className="w-full bg-white/20 h-1 rounded-full overflow-hidden">
                          <div className="bg-primary-500 h-full w-[45%] rounded-full"></div>
                        </div>
                        <div className="flex items-center justify-between text-[9px] text-white/75 font-mono">
                          <span>18:24 / 42:10</span>
                          <div className="flex items-center gap-2">
                            <Volume2 className="w-3 h-3 text-white/80" />
                            <Maximize2 className="w-3 h-3 text-white/80" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Realtime Instant Payout Toast */}
                  <div className="p-2.5 sm:p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50 text-xs text-emerald-950 dark:text-emerald-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <Wallet className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-foreground text-xs truncate">
                          استلام فوري عبر إنستا باي (InstaPay)
                        </p>
                        <p className="text-[10px] text-muted truncate">
                          تم تحويل 450 ج.م مباشرة إلى حسابك البنكي • 0% عمولة
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded-md shrink-0 ms-2">
                      +450 ج.م
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
