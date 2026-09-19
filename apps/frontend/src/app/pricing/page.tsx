"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import {
  MarketingHeader,
  MarketingFooter,
  PricingMatrix,
  MarketingFaq,
  PlanItem,
  FaqItem,
} from "@/components/marketing";

const plans: PlanItem[] = [
  {
    name: "التجربة المجانية",
    price: "0",
    period: "7 أيام تجريبية كاملة",
    desc: "ابدأ تجربة منصتك التعليمية بكامل إمكانياتها بدون أي التزام مالي.",
    features: [
      "كورس تعليمي واحد بجميع وحداته ودروسه",
      "حتى 50 طالباً مسجلاً",
      "نطاق فرعي رسمي لأكاديميتك (subdomain)",
      "مشغل فيديو محمي بعلامة مائية باسم ورقم الطالب",
      "استقبال وتأكيد إيصالات التحويل (محفظة إلكترونية وإنستا باي)",
      "كود تعريفي تلقائي لكل طالب (STU-XXXX)",
      "نظام التعليقات والأسئلة المباشرة على الدروس",
    ],
    cta: "ابدأ تجربتك المجانية",
    href: "/register?plan=FREE",
    featured: false,
  },
  {
    name: "الباقة الأساسية",
    priceMonthly: "499",
    priceYearly: "4,990",
    desc: "الانطلاقة المثالية لبناء مكتبة دوراتك وإدارة مبيعاتك وأرباحك.",
    features: [
      "حتى 3 كورسات تعليمية كاملة",
      "حتى 150 طالباً نشط",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "نظام كوبونات خصم ترويجية بنسب وحدود مخصصة",
      "إدارة واعتماد إيصالات الدفع وطلبات الانضمام",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تخصيص كامل لبيانات وهوية الأكاديمية وأرقام التحويل",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
    cta: "اختر الأساسية",
    href: "/register?plan=BASIC",
    featured: false,
  },
  {
    name: "الباقة الاحترافية (PRO)",
    priceMonthly: "999",
    priceYearly: "9,990",
    desc: "الخيار الأكثر شمولاً للأكاديميات المتنامية والمحتوى المكثف والتحليلات.",
    features: [
      "حتى 10 كورسات تعليمية كاملة",
      "حتى 500 طالب نشط",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "إدارة واعتماد إيصالات الدفع وطلبات الانضمام",
      "مشغل فيديو آمن بعلامة مائية وسرعات تشغيل متعددة",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
    cta: "احصل على الاحترافية",
    href: "/register?plan=PRO",
    featured: true,
  },
  {
    name: "باقة ULTRA",
    priceMonthly: "1,500",
    priceYearly: "15,000",
    desc: "كل مميزات المنصة لأكبر الأكاديميات: تحليلات متقدمة ويوتيوب وحدود قصوى.",
    features: [
      "حتى 20 كورساً تعليمياً كاملاً",
      "حتى 1,000 طالب نشط",
      "إحصائيات المشاهدات ودقائق تفاعل الطلاب ونسب الإكمال",
      "تشغيل فيديوهات يوتيوب المحمية بمشغل رِواق الآمن",
      "بنك أسئلة واختبارات MCQ إلكترونية بتصحيح فوري",
      "كوبونات خصم وقسائم شراء غير محدودة",
      "إدارة مدرسين مساعدين بصلاحيات محددة",
      "تحصيل أرباحك مباشرة بنسبة 100% بدون أي عمولات",
    ],
    cta: "احصل على ULTRA",
    href: "/register?plan=ULTRA",
    featured: false,
    ultra: true,
    badge: "كل المميزات",
  },
  {
    name: "منصة خاصة ومستقلة",
    isCustomService: true,
    desc: "خدمة تطوير وتجهيز منصة ويب وتطبيقات تعليمية متكاملة بسيرفرات خاصة خارج النظام المشترك.",
    features: [
      "سيرفرات وبنية تحتية سحابية مستقلة وخاصة 100%",
      "ربط دومين مخصص كامل خاص بك (www.teacher.com)",
      "كورسات وطلاب ومساحة تخزين غير محدودة",
      "إمكانية تطوير ورفع تطبيقات موبايل (iOS & Android)",
      "ربط بوابات دفع إلكترونية وبنكية مباشرة (Visa, Meeza, Fawry)",
      "لوحة تحكم إدارية خاصة وتعديلات برمجية مخصصة",
      "فريق دعم فني وتطوير مخصص لمشروعك",
    ],
    cta: "تواصل لطلب منصتك الخاصة",
    href: "https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9",
    featured: false,
    badge: "خدمة مخصصة",
  },
];

const pricingFaqs: FaqItem[] = [
  {
    q: "ما هي خدمة المنصة والتطبيقات المستقلة؟",
    a: "هي خدمة تطوير برمجية متكاملة نقدمها للمعلمين والمؤسسات الكبرى لبناء منصتهم وتطبيقات الموبايل (iOS & Android) على سيرفرات وبنية تحتية خاصة ومستقلة تماماً عن النظام السحابي المشترك.",
  },
  {
    q: "هل أحتاج بطاقة ائتمان للتجربة المجانية؟",
    a: "لا، التجربة المجانية 7 أيام بدون أي بيانات دفع. يمكنك إنشاء حسابك والبدء مباشرة وتفعيل أي باقة لاحقاً وقتما تشاء.",
  },
  {
    q: "هل يمكنني الترقية أو تغيير الباقة لاحقاً؟",
    a: "نعم، يمكنك الترقية في أي وقت من لوحة التحكم مع احتساب المتبقي من الباقة الحالية تلقائياً دون أي انقطاع للخدمة.",
  },
  {
    q: "كيف يستلم المعلم أرباحه ومبيعاته؟",
    a: "الطلاب يحولون مباشرة إلى محفظتك الإلكترونية أو إنستا باي ويرفعون الإيصال، وتقوم أنت بالموافقة بنقرة واحدة لتفعيل الدورة.",
  },
  {
    q: "ماذا يحدث عند انتهاء فترة الاشتراك؟",
    a: "لا يتم حذف أي بيانات أو كورسات. تظل بياناتك ومحتواك في أمان تام حتى تقوم بتجديد الاشتراك.",
  },
];

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary-500/20 overflow-x-hidden" dir="rtl">
      {/* 1. NAVBAR */}
      <MarketingHeader
        currentUser={null}
        mobileOpen={mobileOpen}
        userDropdownOpen={userDropdownOpen}
        onToggleMobile={() => setMobileOpen(!mobileOpen)}
        onToggleUser={() => setUserDropdownOpen(!userDropdownOpen)}
        onLogout={() => {}}
      />

      {/* 2. HERO */}
      <section className="border-b border-border-ui bg-surface py-16 md:py-20 text-center">
        <div className="max-w-5xl mx-auto px-5 space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary-500/20 bg-primary-50 dark:bg-primary-950/40 text-xs font-bold text-primary-700 dark:text-primary-300">
            <Sparkles className="w-3.5 h-3.5 text-primary-600" />
            <span>باقات وأسعار أكاديمية رِواق التعليمية • Riwaq Academy</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground text-balance">
            باقات أسعار أكاديمية رِواق التعليمية
            <span className="block text-primary-600 dark:text-primary-400 mt-2">
              استثمر في نمو أكاديميتك الذكية
            </span>
          </h1>

          <p className="text-base md:text-lg text-muted max-w-2xl mx-auto font-medium leading-relaxed text-pretty">
            ابدأ تجربتك المجانية في رِواق لمدة 7 أيام كاملة، ثم اختر باقتك المفضلة واستقبل 100% من أرباحك مباشرة دون أي عمولات.
          </p>
        </div>
      </section>

      {/* 3. PRICING MATRIX */}
      <section className="max-w-7xl mx-auto px-5 py-16">
        <PricingMatrix
          plans={plans}
          billingCycle={billingCycle}
          onBillingCycleChange={setBillingCycle}
        />
      </section>

      {/* 4. FAQS */}
      <MarketingFaq faqs={pricingFaqs} />

      {/* 5. FOOTER */}
      <MarketingFooter />
    </div>
  );
}
