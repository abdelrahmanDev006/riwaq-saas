export function HowItWorks() {
  const steps = [
    {
      num: "01",
      title: "أنشئ أكاديميتك في 60 ثانية",
      description: "سجّل مجاناً، واختر اسم أكاديميتك ونطاقك الخاص بدون الحاجة لبطاقة بنكية وبدون تعقيد تقني.",
    },
    {
      num: "02",
      title: "ارفع محاضراتك وحدد وسائل الدفع",
      description: "نظّم الدروس والوحدات والاختبارات، وحدد أرقام فودافون كاش وإنستا باي لاستقبال الدفعات المباشرة.",
    },
    {
      num: "03",
      title: "انشر الرابط واستقبل طلابك",
      description: "شارك رابط الأكاديمية الخاص بك واعتمد اشتراكات الطلاب فوراً بنقرة واحدة وتابع أرباحك الصافية.",
    },
  ];

  return (
    <section id="how-it-works" className="py-20 border-b border-border-ui bg-surface-hover/20">
      <div className="max-w-7xl mx-auto px-5">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
            طريقة العمل
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
            انطلق في ثلاثة خطوات بسيطة
          </h2>
          <p className="text-base text-muted font-medium leading-relaxed text-pretty">
            لا تحتاج لخبرة برمجية أو تكاليف تأسيس ضخمة. ابدأ في دقائق مع رِواق.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step) => (
            <div
              key={step.num}
              className="rounded-2xl border border-border-ui bg-surface p-7 space-y-4 shadow-xs"
            >
              <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-950/50 text-primary-700 dark:text-primary-300 font-black text-xl flex items-center justify-center border border-primary-500/20">
                {step.num}
              </div>
              <h3 className="text-lg font-black text-foreground">{step.title}</h3>
              <p className="text-sm text-muted leading-relaxed font-medium">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
