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
    a: "لا على الإطلاق! يمكنك تسجيل حسابك وإنشاء أكاديميتك فوراً لمدة 7 أيام بكامل المزايا، وتستطيع الترقية في أي وقت ترغب فيه.",
  },
  {
    q: "هل تأخذ رِواق أي عمولة أو نسبة مئوية من مبيعاتي؟",
    a: "صفر عمولة تماماً (0%). أنت تدفع فقط قيمة اشتراك باقتك الثابتة، وكل جنيه يدفعه طلابك يدخل محفظتك الإلكترونية أو حسابك البنكي بنسبة 100% وبشكل فوري ومباشر دون أي خصومات أو فترات انتظار.",
  },
  {
    q: "كيف يستلم المعلم أمواله ومبيعات الكورسات؟",
    a: "تستلم أموالك مباشرة ودون أي وسيط! يقوم الطالب بالتحويل لمحفظتك الإلكترونية (فودافون كاش، أورنج، اتصالات، وي) أو إنستا باي ويرفع إيصال التحويل، وتقوم أنت بالموافقة بنقرة واحدة ليفتح المحتوى تلقائياً للطالب.",
  },
  {
    q: "كيف تحمي منصة رِواق فيديوهاتي من التسريب وتصوير الشاشة؟",
    a: "نستخدم مشغل فيديو محمي بتشفير متطور مع علامة مائية ديناميكية ذكية تتحرك في مواضع عشوائية طوال الفيديو باسم الطالب ورقم هاتفه وكوده التعريفي، بالإضافة للكشف التلقائي عن برامج تسجيل الشاشة وOBS وحظرها فوراً.",
  },
  {
    q: "هل يمكنني استخدام فيديوهاتي المرفوعة مسبقاً على يوتيوب؟",
    a: "نعم بالتأكيد! تدعم رِواق ربط فيديوهات يوتيوب غير المدرجة (Unlisted) وتغليفها بالكامل داخل مشغل رِواق الآمن، مع تفعيل حظر تصوير الشاشة والعلامة المائية المتحركة، مما يوفر عليك استهلاك مساحات التخزين مع الحفاظ على الحماية القصوى.",
  },
  {
    q: "هل يحتاج الطالب لتحميل تطبيق خاص من متجر التطبيقات؟",
    a: "لا، تعمل المنصة بتقنية تطبيق الويب التقدمي (PWA) فائقة السرعة؛ يستطيع الطالب فتح الأكاديمية وإضافتها كأيقونة تطبيق مباشر على الشاشة الرئيسية لهواتف آيفون وأندرويد وأجهزة الكمبيوتر دون تحميل شاق، ودون استقطاع عمولة 30% لمتجري Apple و Google.",
  },
  {
    q: "كيف تمنعون مشاركة الحساب الواحد بين أكثر من طالب؟",
    a: "تعتمد المنصة على نظام ذكي يمنع تسجيل الدخول المتزامن من أكثر من جهاز لنفس الحساب، بالإضافة للعلامة المائية الإجبارية التي تفضح أي طالب يحاول مشاركة شاشته أو بيع حسابه لزملائه.",
  },
  {
    q: "هل يمكنني الترقية من باقة إلى أخرى لاحقاً؟",
    a: "نعم بكل تأكيد، يمكنك ترقية باقتك في أي لحظة من داخل لوحة التحكم مع احتساب الأيام المتبقية من اشتراكك الحالي تلقائياً دون أي فقد للبيانات.",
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
