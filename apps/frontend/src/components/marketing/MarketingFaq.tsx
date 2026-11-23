"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface FaqItem {
  q: string;
  a: string;
}

export const defaultFaqs: FaqItem[] = [
  {
    q: "هل أحتاج إلى بطاقة ائتمان للتسجيل في التجربة المجانية؟",
    a: "تقدر تبدأ تجربة مجانية لمدة 7 أيام بمزايا ألترا من غير بطاقة بنكية.",
  },
  {
    q: "هل تأخذ رِواق أي عمولة أو نسبة مئوية من مبيعاتي؟",
    a: "رِواق ما بتخصمش عمولة من مبيعات الكورسات لما الطالب يحوّل لك مباشرة. رسوم التحويل، لو موجودة، بتتحدد حسب وسيلة الدفع.",
  },
  {
    q: "كيف يستلم المعلم أمواله ومبيعات الكورسات؟",
    a: "الطالب بيحوّل لك على إنستا باي أو المحفظة الإلكترونية، وبعدها بيرفع الإيصال. لما تراجعه وتوافق عليه، المحتوى بيتفتح للطالب.",
  },
  {
    q: "إزاي رِواق بتتحكم في الوصول للفيديوهات؟",
    a: "رِواق بتتأكد إن الطالب مسموح له يشوف الدرس، وبتستخدم رابط مؤقت للفيديو المرفوع. العلامة المائية بتظهر ببيانات الطالب أثناء المشاهدة وبتساعدك تتتبّع مصدر النسخة لو اتشاركت.",
  },
  {
    q: "هل أقدر أستخدم فيديوهاتي من يوتيوب؟",
    a: "باقة ألترا بتعرض فيديوهات يوتيوب غير المدرجة جوّه الدرس بعلامة مائية. المشاهدة من يوتيوب نفسه بتخضع لإعدادات الفيديو هناك.",
  },
  {
    q: "هل يحتاج الطالب لتحميل تطبيق خاص من متجر التطبيقات؟",
    a: "الطالب يقدر يفتح الأكاديمية من المتصفح، ويضيفها للشاشة الرئيسية لو المتصفح والجهاز بيدعموا الإضافة.",
  },
  {
    q: "هل الحماية بتمنع تسجيل الشاشة؟",
    a: "بعض اختصارات التصوير ممكن توقف العرض لحظيًا. أدوات تسجيل الشاشة بتختلف من جهاز للتاني، والميزة الأساسية هنا هي العلامة المائية والتحكم في مين يقدر يشوف الدرس.",
  },
  {
    q: "هل يمكنني الترقية من باقة إلى أخرى لاحقاً؟",
    a: "تقدر تطلب ترقية الباقة من لوحة التحكم بالسعر الظاهر للمدة اللي اخترتها. الباقة الجديدة بتتفعّل بعد اعتماد الإدارة لإيصال الاشتراك.",
  },
];

export interface MarketingFaqProps {
  faqs?: FaqItem[];
}

export function MarketingFaq({ faqs = defaultFaqs }: MarketingFaqProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section id="faq" className="py-20 border-b border-border-ui bg-surface scroll-mt-20">
      <div className="max-w-3xl mx-auto px-5">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <p className="text-xs font-black text-primary-600 uppercase tracking-wider">
            الأسئلة الشائعة
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground text-balance">
            إجابات لكل ما يدور في ذهنك
          </h2>
          <p className="text-base text-muted font-medium leading-relaxed text-pretty">
            إليك أبرز الاستفسارات التي يطرحها المعلمون وصناع المحتوى قبل الانضمام لرِواق.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((f, i) => {
            const isOpen = openFaq === i;
            const answerId = `faq-answer-${i}`;

            return (
              <div
                key={f.q}
                className={`rounded-2xl border bg-background overflow-hidden transition-colors ${
                  isOpen ? "border-primary-400" : "border-border-ui"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  className="w-full flex items-center justify-between gap-4 px-6 py-4.5 text-start font-black text-sm md:text-base text-foreground"
                >
                  <span>{f.q}</span>
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      isOpen ? "bg-primary-600 text-white rotate-180" : "bg-surface-hover text-muted"
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </button>
                <div id={answerId} className={`faq-answer ${isOpen ? "open" : ""}`}>
                  <div>
                    <p className="px-6 pb-5 text-sm text-muted leading-relaxed font-medium">
                      {f.a}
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
