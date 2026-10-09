import { UserPlus, UploadCloud, Rocket } from "lucide-react";

export function HowItWorks() {
  const steps = [
    {
      num: "01",
      icon: UserPlus,
      title: "أنشئ حساب أكاديميتك",
      description: "سجّل مجاناً، واختر اسم أكاديميتك ونطاقك الخاص بدون الحاجة لبطاقة بنكية وبدون أي تعقيد تقني.",
    },
    {
      num: "02",
      icon: UploadCloud,
      title: "ارفع محاضراتك وحدد وسائل الدفع",
      description: "نظّم الدروس والوحدات والاختبارات، وحدد بيانات المحفظة الإلكترونية وإنستا باي ليحوّل الطالب ويرفع إيصالاً للمراجعة.",
    },
    {
      num: "03",
      icon: Rocket,
      title: "انشر الرابط واستقبل طلابك",
      description: "شارك رابط الأكاديمية، ثم راجع إيصالات الطلاب واعتمد المدفوعات الصحيحة لتفعيل المحتوى وتابع سجلات المبيعات.",
    },
  ];

  return (
    <section id="how-it-works" className="py-20 border-b border-border-ui bg-surface-hover/30">
      <div className="max-w-7xl mx-auto px-5">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <p className="text-xs font-black text-primary-600 dark:text-primary-400 uppercase tracking-wider">
            طريقة العمل
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
            انطلق في ثلاثة خطوات بسيطة
          </h2>
          <p className="text-base text-muted font-medium leading-relaxed text-pretty">
            لا تحتاج لخبرة برمجية أو تكاليف تأسيس ضخمة. ابدأ في دقائق مع رِواق.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="rounded-3xl border border-border-ui bg-surface p-7 sm:p-8 space-y-5 shadow-sm hover:border-primary-300 transition-all hover:shadow-md group"
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800/60 flex items-center justify-center group-hover:bg-primary-600 group-hover:text-white transition-colors shadow-2xs">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-2xl font-black font-mono text-primary-600/40 dark:text-primary-400/40 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                    {step.num}
                  </span>
                </div>
                <h3 className="text-lg font-black text-foreground">{step.title}</h3>
                <p className="text-sm text-muted leading-relaxed font-medium">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
