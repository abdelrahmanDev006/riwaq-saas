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
    a: "لا تحتاج بطاقة بنكية. التجربة 7 أيام بمزايا ULTRA حتى 20 دورة و1000 طالب. تنتهي المزايا عند الموعد المحدد؛ يغلق التسجيل والشراء الجديد، وتتوقف تعديلات المعلم بعد مهلة 3 أيام. يبقى المحتوى المشترى للطلاب المسجلين وفق صلاحيات الوصول.",
  },
  {
    q: "كيف يستلم المعلم أمواله ومبيعات الكورسات؟",
    a: "تستلم أموالك مباشرة ودون أي وسيط! يقوم الطالب بالتحويل لمحفظتك الإلكترونية أو إنستا باي ويرفع إيصال التحويل، وتقوم أنت بالموافقة بنقرة واحدة ليفتح المحتوى تلقائياً للطالب.",
  },
  {
    q: "كيف تحمي منصة رِواق فيديوهاتي من التسريب؟",
    a: "نعرض علامة مائية متحركة ببيانات الطالب المتاحة ونتحقق من صلاحية وصوله للمحتوى. ضوابط المتصفح تقلل إساءة الاستخدام، ولا تضمن منع نسخ الفيديو أو تسجيله.",
  },
  {
    q: "هل تعمل المنصة بسلاسة على الهواتف الذكية؟",
    a: "نعم، رِواق مصممة لتكون متجاوبة بالكامل وخفيفة وسريعة على هواتف الأندرويد والآيفون والأجهزة اللوحية وأجهزة الكمبيوتر.",
  },
  {
    q: "هل يمكنني الترقية من باقة إلى أخرى لاحقاً؟",
    a: "يمكنك طلب التجديد أو تغيير الباقة من لوحة التحكم وإرسال إيصال التحويل للمراجعة. راجع بيانات الباقة والمدة المعروضة قبل الدفع.",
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
