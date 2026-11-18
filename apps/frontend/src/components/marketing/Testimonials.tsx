import { Quote, Star } from "lucide-react";

export function Testimonials() {
  const testimonials = [
    {
      name: "أ. طارق سليم",
      role: "مؤسس أكاديمية الفيزياء للثانوية العامة",
      quote:
        "رِواق وفّرت عليّ تكاليف إنشاء تطبيق خاص وصيانته. الطلاب سعداء جداً بالسرعة وسهولة مشاهدة المحاضرات، ونظام تتبع المشاهدات أتاح لي معرفة الطلاب الملتزمين بدقة.",
      stats: "+2,400 طالب",
      rating: 5,
    },
    {
      name: "د. منى عبد الرحمن",
      role: "مديرة منصة PharmaCore التعليمية",
      quote:
        "ميزة العلامة المائية الديناميكية أوقفت تسريب المحتوى تماماً لأول مرة منذ سنوات. مشغل الفيديو سريع وآمن واستقبال الدفع عبر إنستا باي جعل إدارة المبيعات أسهل بكثير.",
      stats: "+850 طالباً",
      rating: 5,
    },
    {
      name: "م. حسام الدين",
      role: "مدرب علوم الحاسب وهندسة البرمجيات",
      quote:
        "أفضل قرار اتخذته لمشروعي التعليمي هو الانتقال إلى رِواق. الاستقلالية الكاملة، عدم وجود أي عمولة على المبيعات، والدعم الفني السريع جعل التجربة استثنائية.",
      stats: "+1,600 طالب",
      rating: 5,
    },
  ];

  return (
    <section id="testimonials" className="py-20 border-b border-border-ui bg-surface-hover/20">
      <div className="max-w-7xl mx-auto px-5">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
            شهادات وتجارب
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
            ماذا يقول شركاء النجاح عن رِواق؟
          </h2>
          <p className="text-base text-muted font-medium leading-relaxed text-pretty">
            استمع لتجارب حقيقية من مدربين ومعلمين يعتمدون على رِواق يومياً في تنمية أعمالهم التعليمية.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((t, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-border-ui bg-surface p-7 flex flex-col justify-between space-y-6 shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div
                    className="flex items-center gap-1 text-amber-500"
                    aria-label={`تقييم ${t.rating} من 5 نجوم`}
                  >
                    {[...Array(t.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                  <Quote className="w-6 h-6 text-primary-600/30" />
                </div>

                <p className="text-sm text-foreground leading-relaxed font-medium">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-border-ui">
                <p className="font-black text-sm text-foreground">{t.name}</p>
                <p className="text-xs text-muted font-medium mt-0.5">{t.role}</p>
                <p className="text-xs font-bold text-primary-600 dark:text-primary-400 mt-2">
                  {t.stats}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
