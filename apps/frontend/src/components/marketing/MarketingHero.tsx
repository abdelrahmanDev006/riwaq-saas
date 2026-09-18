import Link from "next/link";
import { ArrowLeft, Check, Play, Shield, TrendingUp } from "lucide-react";
import { MetricStrip } from "@/components/ui/MetricStrip";

export function MarketingHero() {
  return (
    <section className="relative overflow-hidden border-b border-border-ui bg-surface py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Text & CTAs */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-500/20 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-primary-600 animate-pulse"></span>
              منصة سحابية متكاملة لصناع التعليم
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground text-balance leading-tight">
              منصة واحدة لبناء أكاديميتك وإدارتها
            </h1>

            <p className="text-base sm:text-lg text-muted font-medium leading-relaxed max-w-xl text-pretty">
              انشر دوراتك، أدر طلابك ومدفوعاتك، واحمِ محتواك—من مكان واحد باسمك.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-6 py-3.5 text-base font-black text-white hover:bg-primary-700 transition-colors shadow-xs"
              >
                <span>ابدأ تجربتك المجانية</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
              </Link>

              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border-ui bg-surface px-6 py-3.5 text-base font-bold text-foreground hover:bg-surface-hover transition-colors"
              >
                <Play className="w-4 h-4 text-primary-600" />
                <span>شاهد كيف تعمل</span>
              </a>
            </div>

            {/* Proof Points */}
            <div className="pt-3 flex flex-wrap items-center gap-y-2 gap-x-5 text-xs font-bold text-muted">
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>تجربة مجانية 7 أيام</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>بدون بطاقة بنكية</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>تفعيل فوري للأكاديمية</span>
              </div>
            </div>
          </div>

          {/* Product Preview Mockup */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-border-ui bg-surface-hover/30 p-2 sm:p-3 shadow-xl">
              <div className="rounded-xl border border-border-ui bg-surface overflow-hidden shadow-xs">
                {/* Mockup Header */}
                <div className="flex items-center justify-between border-b border-border-ui px-4 py-3 bg-surface-hover/40">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-danger-500/80"></span>
                    <span className="w-3 h-3 rounded-full bg-warning-500/80"></span>
                    <span className="w-3 h-3 rounded-full bg-success-500/80"></span>
                  </div>
                  <div className="text-xs font-mono text-muted bg-surface px-3 py-1 rounded-md border border-border-ui dir-ltr">
                    academy.riwaq.om/dashboard
                  </div>
                  <div className="text-xs font-bold text-primary-600">رِواق</div>
                </div>

                {/* Mockup Content */}
                <div className="p-4 sm:p-5 space-y-4">
                  {/* Context bar */}
                  <div className="flex items-center justify-between pb-3 border-b border-border-ui/60">
                    <div>
                      <p className="text-xs font-bold text-muted">أكاديمية النخبة التعليمية</p>
                      <p className="text-base font-black text-foreground">لوحة التحكم الرئيسية</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300">
                      نشطة
                    </span>
                  </div>

                  {/* Metrics preview */}
                  <MetricStrip
                    items={[
                      { label: "الطلاب المسجلون", value: "1,840", hint: "+18% هذا الشهر" },
                      { label: "صافي الأرباح", value: "28,500 ر.س", hint: "0% عمولة مقتطعة" },
                      { label: "إكمال الدروس", value: "94.2%", hint: "معدل تفاعل مرتفع" },
                    ]}
                  />

                  {/* Operational Rows */}
                  <div className="rounded-xl border border-border-ui overflow-hidden">
                    <div className="px-3 py-2 bg-surface-hover/50 text-xs font-bold text-muted flex justify-between border-b border-border-ui">
                      <span>أحدث الدورات المنشورة</span>
                      <span>الحالة</span>
                    </div>
                    <div className="divide-y divide-border-ui text-xs">
                      <div className="px-3 py-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-primary-600" />
                          <span className="font-bold text-foreground">الفيزياء المتقدمة للثانوية</span>
                        </div>
                        <span className="text-muted">480 طالباً • محمي</span>
                      </div>
                      <div className="px-3 py-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-3.5 h-3.5 text-primary-600" />
                          <span className="font-bold text-foreground">مفاهيم الرياضيات والتحليل</span>
                        </div>
                        <span className="text-muted">320 طالباً • محمي</span>
                      </div>
                    </div>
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
