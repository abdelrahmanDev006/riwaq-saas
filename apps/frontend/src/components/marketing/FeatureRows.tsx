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
      badge: "استقلال تام 100%",
      badgeColor: "bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border-primary-200/60 dark:border-primary-800/60",
      iconBg: "bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 border-primary-100 dark:border-primary-800/60",
      title: "أكاديميتك برابطك وهوية علامتك التجارية",
      description:
        "منصة تعليمية متكاملة بنطاق رسمي مخصص باسمك مع شعارك وألوانك المعتمدة، وعزل كامل لقواعد بياناتك وطلابك دون أي ظهور لاسم منصة وسيطة.",
      benefits: [
        "نطاق فرعي رسمي مخصص لأكاديميتك مجاناً (YourName.riwaq-academy.org)",
        "تخصيص كامل للشعار والاسم وألوان المنصة وصفحات تسجيل الطلاب",
        "عزل تام وسحابي مشفر لقواعد البيانات وسجلات طلابك ومحاضراتك",
      ],
      tags: ["نطاق مخصص مجاناً", "شهادة SSL مشفرة", "بدون إعلانات خارجية"],
    },
    {
      id: "security",
      icon: ShieldCheck,
      badge: "حماية DRM نشطة",
      badgeColor: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60",
      iconBg: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800/60",
      title: "مشغل فيديو ذكي يمنع التسريب وتصوير الشاشة",
      description:
        "تشفير متقدم لروابط المحاضرات مع علامة مائية ذكية تدمج كود الطالب وهاتفه وتتحرك باستمرار لمنع أي محاولة لتسجيل الشاشة أو تداول دروسك.",
      benefits: [
        "علامة مائية ثلاثية (الاسم، الهاتف، الكود) تتحرك عشوائياً فوق الفيديو",
        "حظر تلقائي لأدوات وبرامج تصوير وتسجيل الشاشة وOBS",
        "منع مشاركة الحسابات وحظر الفتح المتزامن من أكثر من جهاز",
      ],
      tags: ["علامة مائية ديناميكية", "حظر لقطات الشاشة", "منع الحسابات المشتركة"],
    },
    {
      id: "revenue",
      icon: Wallet,
      badge: "0% عمولة للمنصة",
      badgeColor: "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/60",
      iconBg: "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-800/60",
      title: "استقبل كامل أرباحك فوراً في محفظتك",
      description:
        "أرباح دوراتك ملك لك وحدك بنسبة 100%. يستقبل حسابك تحويلات الطلاب مباشرة عبر إنستا باي والمحفظة الإلكترونية دون وسيط وبدون اقتطاع أي نسبة.",
      benefits: [
        "0% نسبة مقتطعة من مبيعاتك (لا نأخذ أي عمولة على اشتراكات الطلاب)",
        "تحويل لحظي فوري لمحفظتك البنكية أو المحفظة الإلكترونية",
        "إنشاء كوبونات وخصومات ترويجية مرنة لزيادة مبيعاتك",
      ],
      tags: ["دعم إنستا باي والمحافظ", "تحويل فوري لحظي", "بدون فترات تسوية"],
    },
    {
      id: "learning",
      icon: Award,
      badge: "تصحيح آلي فوري ⚡",
      badgeColor: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/60",
      iconBg: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-800/60",
      title: "متابعة حضور الطلاب واختبارات ذاتية التصحيح",
      description:
        "لوحة تحكم ذكية تمنحك إحصائيات دقيقة عن تقدم كل طالب: نسب مشاهدة المحاضرات، تواريخ الحضور، مع بنك أسئلة واختبارات بتصحيح فوري دون جهد يدوي.",
      benefits: [
        "تتبع لحظي لنسبة إتمام ومشاهدة كل درس لكل طالب على حدة",
        "اختبارات تفاعلية بتصحيح آلي فوري مع تحديد درجات النجاح",
        "مساحة نقاشات وأسئلة واستفسارات مخصصة تحت كل محاضرة",
      ],
      tags: ["تقارير تقدم لحظية", "اختبارات تفاعلية", "أسئلة واستفسارات الدروس"],
    },
  ];

  return (
    <section id="features" className="py-20 sm:py-24 border-b border-border-ui bg-surface">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 text-xs font-bold border border-primary-200/60 dark:border-primary-800/60 shadow-2xs">
            <Zap className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
            <span>مميزات نظام رِواق السحابي</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-foreground text-balance leading-tight">
            أربع ركائز أساسية صُممت لنجاح أكاديميتك
          </h2>
          <p className="text-base sm:text-lg text-muted font-medium leading-relaxed text-pretty">
            حلول متكاملة تمنحك الاستقلالية الكاملة، أعلى معايير الأمان ضد التسريب، وأرباحاً بدون اقتطاع.
          </p>
        </div>

        {/* 2x2 High-Readability Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.id}
                className="rounded-3xl border border-border-ui bg-surface p-7 sm:p-9 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-6 group"
              >
                <div className="space-y-4">
                  {/* Top Row: Large Icon + Badge */}
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-13 h-13 rounded-2xl flex items-center justify-center border shadow-xs ${f.iconBg}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${f.badgeColor}`}
                    >
                      {f.badge}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-2.5 pt-1">
                    <h3 className="text-xl sm:text-2xl font-black text-foreground text-balance leading-snug">
                      {f.title}
                    </h3>
                    <p className="text-sm sm:text-base text-muted font-medium leading-relaxed text-pretty">
                      {f.description}
                    </p>
                  </div>

                  {/* Checklist Points */}
                  <ul className="space-y-3 pt-2">
                    {f.benefits.map((benefit, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm font-bold text-foreground">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="leading-normal">{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Bottom Tags Strip */}
                <div className="pt-4 border-t border-border-ui/70 flex flex-wrap items-center gap-2">
                  {f.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-surface-hover/70 border border-border-ui text-[11px] font-bold text-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
