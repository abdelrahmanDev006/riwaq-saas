import {
  CheckCircle2,
  Globe,
  ShieldCheck,
  Award,
  Wallet,
  Zap,
} from "lucide-react";

export function FeatureRows() {
  const features = [
    {
      id: "identity",
      icon: Globe,
      badge: "100% استقلالية",
      badgeColor: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200/60 dark:border-blue-800/60",
      iconBg: "bg-blue-50 dark:bg-blue-950/60 border-blue-200/60 dark:border-blue-800/60",
      iconColor: "text-blue-600 dark:text-blue-400",
      title: "هويتك ونطاقك المستقل",
      description:
        "منصة تعليمية رسمية باسمك، شعارك وألوانك المعتمدة بنطاق فرعي مخصص مجاناً، وعزل كامل لبياناتك دون وسيط.",
      highlight: "نطاق رسمي مخصص + شهادة SSL مجاناً",
    },
    {
      id: "security",
      icon: ShieldCheck,
      badge: "حماية وعلامة مائية",
      badgeColor: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60",
      iconBg: "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/60 dark:border-emerald-800/60",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      title: "مشغل آمن يمنع التسريب",
      description:
        "علامة مائية متحركة ببيانات الطالب وهاتفه، مع تشفير الروابط وحظر برامج تصوير الشاشة ومنع مشاركة الحسابات.",
      highlight: "علامة مائية ديناميكية + منع التسجيل",
    },
    {
      id: "revenue",
      icon: Wallet,
      badge: "0% عمولة للمنصة",
      badgeColor: "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/60",
      iconBg: "bg-amber-50 dark:bg-amber-950/60 border-amber-200/60 dark:border-amber-800/60",
      iconColor: "text-amber-600 dark:text-amber-400",
      title: "أرباحك 100% في محفظتك",
      description:
        "تحصيل مباشر لأموالك عبر إنستا باي والمحافظ الإلكترونية فورياً، دون وسطاء وبدون اقتطاع أي عمولة من مبيعاتك.",
      highlight: "تحويل فوري ومباشر دون فترات انتظار",
    },
    {
      id: "learning",
      icon: Award,
      badge: "تصحيح ومتابعة لحظية",
      badgeColor: "bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-200/60 dark:border-violet-800/60",
      iconBg: "bg-violet-50 dark:bg-violet-950/60 border-violet-200/60 dark:border-violet-800/60",
      iconColor: "text-violet-600 dark:text-violet-400",
      title: "اختبارات وتصحيح ذاتي",
      description:
        "بنك أسئلة متكامل بتصحيح آلي فوري، مع لوحة ذكية لتتبع نسب مشاهدة وإنجاز كل طالب لكل درس على حدة.",
      highlight: "تصحيح تلقائي وتقارير حضور وإنجاز",
    },
  ];

  return (
    <section id="features" className="py-14 sm:py-16 border-b border-border-ui bg-surface scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 text-xs font-black border border-primary-200/60 dark:border-primary-800/60 shadow-2xs">
            <Zap className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
            <span>مميزات نظام رِواق السحابي</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-foreground text-balance">
            أربع ركائز أساسية صُممت لنجاح أكاديميتك
          </h2>

          <p className="text-xs sm:text-sm text-muted font-medium leading-relaxed max-w-xl mx-auto">
            حلول متكاملة تمنحك الاستقلالية الكاملة، أعلى معايير الأمان ضد التسريب، وأرباحاً بدون اقتطاع.
          </p>
        </div>

        {/* Concise 4-Column Feature Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.id}
                className="group relative rounded-2xl border border-border-ui bg-surface hover:bg-surface-hover/50 p-5 sm:p-5.5 shadow-2xs hover:shadow-lg hover:border-primary-400 dark:hover:border-primary-500 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  {/* Top Row: Icon + Badge */}
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center border shadow-2xs group-hover:scale-105 transition-transform ${f.iconBg}`}
                    >
                      <Icon className={`w-5 h-5 ${f.iconColor}`} />
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${f.badgeColor}`}
                    >
                      {f.badge}
                    </span>
                  </div>

                  {/* Title & Short Description */}
                  <h3 className="text-base font-black text-foreground mb-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                    {f.title}
                  </h3>
                  <p className="text-xs text-muted font-medium leading-relaxed">
                    {f.description}
                  </p>
                </div>

                {/* Bottom Highlight Feature */}
                <div className="pt-3 mt-4 border-t border-border-ui/60 flex items-center gap-1.5 text-[11px] font-bold text-foreground/85">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{f.highlight}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
