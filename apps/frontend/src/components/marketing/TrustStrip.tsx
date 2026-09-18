export const defaultTrustStats = [
  { value: "+300", label: "أكاديمية تعليمية نشطة" },
  { value: "+18K", label: "طالب مسجل بالمنصة" },
  { value: "+1,200", label: "محاضرة ودورة منشورة" },
  { value: "4.9/5", label: "تقييم رضا المعلمين" },
];

export interface TrustStripProps {
  stats?: { value: string; label: string }[];
}

export function TrustStrip({ stats = defaultTrustStats }: TrustStripProps) {
  return (
    <section className="border-b border-border-ui bg-surface-hover/20 py-8">
      <div className="max-w-7xl mx-auto px-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {stats.map((stat, idx) => (
            <div key={idx} className="space-y-1">
              <p className="text-2xl sm:text-3xl font-black text-primary-600 dark:text-primary-400">
                {stat.value}
              </p>
              <p className="text-xs sm:text-sm font-bold text-muted">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
