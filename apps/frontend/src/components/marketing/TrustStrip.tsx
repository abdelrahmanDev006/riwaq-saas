import { ShieldCheck, Users, GraduationCap, Star, type LucideIcon } from "lucide-react";

export const defaultTrustStats = [
  { value: "7 أيام", label: "تجربة بمزايا ULTRA حتى الموعد المحدد", icon: GraduationCap },
  { value: "20 دورة", label: "الحد الأقصى للدورات في التجربة", icon: GraduationCap },
  { value: "1000 طالب", label: "الحد الأقصى للطلاب في التجربة", icon: Users },
  { value: "0%", label: "عمولة المنصة على التحويلات اليدوية", icon: ShieldCheck },
];

export interface TrustStripProps {
  stats?: { value: string; label: string; icon?: LucideIcon }[];
}

export function TrustStrip({ stats = defaultTrustStats }: TrustStripProps) {
  return (
    <section className="border-b border-border-ui bg-surface py-10">
      <div className="max-w-7xl mx-auto px-5 space-y-8">
        {/* Metric Cards Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {stats.map((stat, idx) => {
            const Icon = stat.icon || Star;
            return (
              <div
                key={idx}
                className="p-4 sm:p-5 rounded-2xl bg-surface-hover/30 border border-border-ui flex items-center gap-3.5 shadow-2xs hover:border-primary-300 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-black text-foreground font-mono">
                    {stat.value}
                  </p>
                  <p className="text-xs font-bold text-muted mt-0.5">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Direct Payout Channels Bar */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-border-ui text-xs font-bold text-muted">
          <span className="flex items-center gap-2 text-foreground font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            تحويل الطالب إلى بيانات المعلم ثم رفع الإيصال للمراجعة عبر:
          </span>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold">
            <span className="px-3 py-1 rounded-lg bg-surface border border-border-ui text-foreground">
              إنستا باي (InstaPay)
            </span>
            <span className="px-3 py-1 rounded-lg bg-surface border border-border-ui text-foreground">
              محافظ إلكترونية وهاتف
            </span>
            <span className="px-3 py-1 rounded-lg bg-surface border border-border-ui text-foreground">
              إيصال تحويل ومراجعة المعلم
            </span>
            <span className="px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300">
              التفعيل بعد اعتماد الإيصال
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
