import { Check, Globe, ShieldCheck, Users, Wallet } from "lucide-react";

export function FeatureRows() {
  const rows = [
    {
      id: "launch",
      icon: Globe,
      eyebrow: "الهوية والاستقلالية",
      title: "أكاديمية مستقلة بالكامل ونطاق خاص باسمك",
      description:
        "احصل على منصة تعليمية متكاملة برابط خاص بك وعزل تام لبياناتك، مع إمكانية وضع شعارك وألوانك المعتمدة ليخوض طلابك تجربة احترافية خاصة بك وحدك.",
      highlights: [
        "نطاق فرعي رسمي مخصص باسم أكاديميتك",
        "عزل تام لقواعد البيانات وسجلات الطلاب والمحاضرات",
        "واجهة عرض عصرية سريعة التحميل على الهواتف والأجهزة اللوحية",
      ],
      reverse: false,
    },
    {
      id: "protect",
      icon: ShieldCheck,
      eyebrow: "الأمان وحماية الملكية",
      title: "مشغل فيديو محمي بعلامة مائية ديناميكية تمنع التسريب",
      description:
        "توقف عن القلق من تسجيل الشاشة وتسريب المحتوى. يدمج مشغل الفيديو المشفر اسم الطالب وهاتفه كعلامة مائية متحركة باستمرار تمنع أي محاولة لتداول دروسك.",
      highlights: [
        "علامة مائية ثلاثية (الاسم، الهاتف، الرقم التعريفي) متحركة عشوائياً",
        "تشفير روابط الفيديو ضد برامج التحميل التلقائي",
        "رصد أدوات تصوير الشاشة وتأمين الحسابات ضد المشاركة المتعددة",
      ],
      reverse: true,
    },
    {
      id: "learners",
      icon: Users,
      eyebrow: "إدارة الطلاب والتعليم",
      title: "متابعة تقدم الطلاب واختبارات قياس الفهم الذكية",
      description:
        "لوحة متابعة فورية تمنحك إحصائيات دقيقة عن كل طالب: نسب المشاهدة، تواريخ إتمام المحاضرات، ونتائج الاختبارات التفاعلية مع دعم الأسئلة والاستفسارات المباشرة.",
      highlights: [
        "تتبع تقدم لحظي لكل درس واختبار لكل طالب على حدة",
        "اختبارات تفاعلية بتصحيح آلي وتحديد درجات النجاح",
        "نظام مناقشات وأسئلة واستفسارات مخصص لكل محاضرة",
      ],
      reverse: false,
    },
    {
      id: "revenue",
      icon: Wallet,
      eyebrow: "المالية والأرباح",
      title: "دفع مباشر في حسابك بدون أي اقتطاع للعمولات",
      description:
        "أرباحك ملك لك بالكامل. نتيح لطلابك الدفع المباشر عبر محافظ فودافون كاش وإنستا باي والبطاقات إلى حسابك الشخصي دون وسيط وبدون اقتطاع أي نسبة من مبيعاتك.",
      highlights: [
        "0% نسبة مقتطعة من مبيعات دوراتك للمنصة",
        "دعم كامل لوسائل الدفع المحلية الشائعة (فودافون كاش وإنستا باي)",
        "أكواد وكوبونات خصم تسويقية مرنة لزيادة مبيعاتك",
      ],
      reverse: true,
    },
  ];

  return (
    <section id="features" className="py-20 border-b border-border-ui bg-surface">
      <div className="max-w-7xl mx-auto px-5">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
            قدرات المنصة
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
            كل ما تحتاجه لإدارة أكاديميتك في منصة واحدة
          </h2>
          <p className="text-base text-muted font-medium leading-relaxed text-pretty">
            حلول برمجية متكاملة مصممة خصيصاً لتمنحك الأمان الكامل، تجربة طالب سلسة، وأرباحاً دون عمولات.
          </p>
        </div>

        <div className="space-y-16">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.id}
                className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-center ${
                  row.reverse ? "lg:flex-row-reverse" : ""
                }`}
              >
                <div
                  className={`lg:col-span-7 space-y-4 ${
                    row.reverse ? "lg:order-2" : "lg:order-1"
                  }`}
                >
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-bold">
                    <Icon className="w-4 h-4 text-primary-600" />
                    <span>{row.eyebrow}</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-foreground text-balance">
                    {row.title}
                  </h3>
                  <p className="text-base text-muted font-medium leading-relaxed text-pretty">
                    {row.description}
                  </p>
                  <ul className="space-y-2.5 pt-2">
                    {row.highlights.map((h, i) => (
                      <li key={i} className="flex items-center gap-2.5 text-sm font-bold text-foreground">
                        <Check className="w-4 h-4 text-primary-600 shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`lg:col-span-5 ${
                    row.reverse ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <div className="rounded-2xl border border-border-ui bg-surface-hover/30 p-6 sm:p-8 space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-xs">
                      <Icon className="w-6 h-6" />
                    </div>
                    <p className="text-lg font-black text-foreground">{row.title}</p>
                    <p className="text-xs text-muted leading-relaxed font-medium">
                      منظومة مصممة لتوفير أعلى معايير الاستقرار والأداء العالي للأكاديمية والطلاب على مدار الساعة.
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
