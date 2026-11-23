import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import PLAN_PRICES from "@riwaq/database/plan-prices.json";

const plans = [
  {
    id: "BASIC",
    name: "الأساسية",
    description: "ابدأ أكاديميتك، بيع كورساتك، وراجع إيصالات طلابك من مكان واحد.",
    courses: "3",
    students: "150",
    includes: "من مزايا الأساسية",
    features: ["كوبونات خصم للكورسات", "إضافة مدرسين مساعدين بصلاحيات تحددها"],
    action: "اختر الأساسية",
  },
  {
    id: "PRO",
    name: "الاحترافية (PRO)",
    description: "اعمل اختبارات واعرف كام طالب بدأ وكمّل كل كورس.",
    courses: "10",
    students: "500",
    includes: "كل مزايا الأساسية، بالإضافة إلى",
    features: ["بنك أسئلة واختبارات بتصحيح تلقائي", "ملخص عدد الطلاب اللي بدأوا الكورس وخلّصوه"],
    action: "اختر الاحترافية",
  },
  {
    id: "ULTRA",
    name: "ألترا (ULTRA)",
    description: "بيع محتواك بمرونة واعرف طلابك بيتابعوا إزاي.",
    courses: "20",
    students: "1,000",
    includes: "كل مزايا PRO، بالإضافة إلى",
    features: [
      "بيع وحدات الكورس بسعر منفصل",
      "إضافة فيديوهاتك من يوتيوب للدروس",
      "تفاصيل المشاهدة والإكمال لكل طالب ودرس",
    ],
    action: "اختر ألترا",
  },
] as const;

const sharedFeatures = [
  { title: "هويتك", description: "اسمك وشعارك ولينك لأكاديميتك." },
  { title: "فيديوهاتك", description: "علامة مائية باسم الطالب." },
  { title: "مبيعاتك", description: "تحويل مباشر من غير عمولة، ومراجعة الإيصالات من حسابك." },
];

const customPlatformContact = "https://wa.me/201026449249?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A9%20%D8%A8%D9%86%D8%A7%D8%A1%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9%20%D8%AE%D8%A7%D8%B5%D8%A9%20%D9%88%D9%85%D8%B3%D8%AA%D9%82%D9%84%D8%A9";

type BillingCycle = "monthly" | "yearly";
type PaidPlanId = (typeof plans)[number]["id"];

interface PlanSelection {
  currentPlan: string;
  selectedPlan: string;
  onSelectPlan: (planId: PaidPlanId) => void;
}

const billingOptions = [
  { cycle: "monthly", label: "شهري" },
  { cycle: "yearly", label: "سنوي" },
] as const;

export function PricingMatrix({
  billingCycle,
  onBillingCycleChange,
  selection,
}: {
  billingCycle: BillingCycle;
  onBillingCycleChange: (cycle: BillingCycle) => void;
  selection?: PlanSelection;
}) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-2">
        <div role="group" aria-label="مدة الاشتراك" className="inline-flex gap-1 rounded-full border border-border-ui bg-surface p-1">
          {billingOptions.map(({ cycle, label }) => (
            <button
              key={cycle}
              type="button"
              onClick={() => onBillingCycleChange(cycle)}
              aria-pressed={billingCycle === cycle}
              className="rounded-full px-5 py-2 text-sm font-bold text-muted transition-colors hover:text-foreground aria-pressed:bg-primary-600 aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">الاشتراك السنوي بسعر 10 شهور</p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {plans.map((plan) => {
          const isCurrent = selection?.currentPlan === plan.id;
          const isSelected = selection?.selectedPlan === plan.id;
          return (
            <article key={plan.id} className={`flex flex-col rounded-2xl border bg-surface p-5 lg:p-7 ${
                isSelected ? "border-primary-500 ring-2 ring-primary-500/25" : "border-border-ui"
              }`}>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-black text-foreground">{plan.name}</h3>
                {isCurrent && (
                  <span className="rounded-full bg-primary-500/10 px-2 py-1 text-xs font-bold text-primary-700 dark:text-primary-300">
                    باقتك الحالية
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted">{plan.description}</p>

              <p className="mt-5 flex items-baseline gap-2 text-foreground">
                <bdi className="text-3xl font-black tabular-nums lg:text-4xl">
                  {PLAN_PRICES[plan.id][billingCycle].toLocaleString("en-US")}
                </bdi>
                <span className="text-sm text-muted">
                  ج.م {billingCycle === "monthly" ? "شهريًا" : "سنويًا"}
                </span>
              </p>

              <dl className="mt-5 space-y-2 border-y border-border-ui py-4 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">كورسات متاحة للبيع</dt>
                  <dd className="font-bold text-foreground">حتى <bdi className="tabular-nums">{plan.courses}</bdi></dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">عدد الطلاب</dt>
                  <dd className="font-bold text-foreground">حتى <bdi className="tabular-nums">{plan.students}</bdi></dd>
                </div>
              </dl>

              <div className="flex-1 py-5">
                <p className="text-sm font-bold text-muted">{plan.includes}</p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              {selection ? (
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selection.onSelectPlan(plan.id)}
                  className={`rounded-xl border px-4 py-2.5 text-center text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 ${
                    isSelected ? "border-primary-600 bg-primary-600 text-white" : "border-border-ui text-foreground hover:border-primary-500 hover:text-primary-600"
                  }`}
                >
                  {isSelected ? "تم اختيار الباقة" : isCurrent ? "جدّد الباقة" : plan.action}
                </button>
              ) : (
                <Link
                  href={`/register?plan=${plan.id}`}
                  className="rounded-xl border border-border-ui px-4 py-2.5 text-center text-sm font-bold text-foreground transition-colors hover:border-primary-500 hover:text-primary-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                >
                  {plan.action}
                </Link>
              )}
            </article>
          );
        })}
      </div>

      <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-border-ui bg-surface">
        <div className="px-5 py-6 sm:px-8">
          <h3 className="text-lg font-black text-foreground">مزايا في كل الباقات</h3>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {sharedFeatures.map(({ title, description }) => (
              <div key={title} className="border-s-2 border-primary-500/40 ps-3">
                <dt className="font-bold text-foreground">{title}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted">{description}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            حد الكورسات بيتحسب للي متاحة للبيع. المسودات والأرشيف خارج الحد، والطالب بيحتفظ بالمحتوى اللي اشتراه.
          </p>
        </div>
        {!selection && (
          <div className="border-t border-border-ui bg-surface-hover/40 px-5 py-5 sm:px-8">
            <h3 className="font-bold text-foreground">محتاج منصة خاصة بيك؟</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              اطلب عرض سعر لمنصة باسمك أو تطبيق موبايل حسب احتياجاتك.
            </p>
            <a
              href={customPlatformContact}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border-ui bg-surface px-3 py-2 text-sm font-bold text-primary-600 transition-colors hover:border-primary-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
            >
              اسأل عن منصة خاصة
              <ArrowLeft aria-hidden="true" className="size-4" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
