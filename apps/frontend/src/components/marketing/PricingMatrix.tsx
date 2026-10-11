import Link from "next/link";
import { Check } from "lucide-react";

export interface PlanItem {
  name: string;
  price?: string;
  priceMonthly?: string;
  priceYearly?: string;
  period?: string;
  desc: string;
  features: string[];
  cta: string;
  href: string;
  featured?: boolean;
  highlight?: boolean;
  ultra?: boolean;
  isCustomService?: boolean;
  badge?: string;
}

export interface PricingMatrixProps {
  plans: PlanItem[];
  billingCycle: "monthly" | "yearly";
  onBillingCycleChange?: (cycle: "monthly" | "yearly") => void;
  compact?: boolean;
}

export function PricingMatrix({
  plans,
  billingCycle,
  onBillingCycleChange,
  compact = false,
}: PricingMatrixProps) {
  return (
    <div className="space-y-10">
      <p className="text-sm text-muted text-center">حد الدورات يخص الدورات المنشورة والمتاحة للبيع. المسودات والأرشيف لا يستهلكان أماكن البيع، وحقوق الطلاب في المحتوى المشترى محفوظة.</p>
      {onBillingCycleChange && (
        <div className="flex items-center justify-center">
          <div className="p-1 rounded-full bg-surface border border-border-ui inline-flex items-center gap-1 shadow-xs">
            <button
              type="button"
              onClick={() => onBillingCycleChange("monthly")}
              aria-pressed={billingCycle === "monthly"}
              className={`px-5 py-2 rounded-full text-sm font-bold transition-colors ${
                billingCycle === "monthly"
                  ? "bg-primary-600 text-white shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              شهري
            </button>
            <button
              type="button"
              onClick={() => onBillingCycleChange("yearly")}
              aria-pressed={billingCycle === "yearly"}
              className={`px-5 py-2 rounded-full text-sm font-bold transition-colors flex items-center gap-1.5 ${
                billingCycle === "yearly"
                  ? "bg-primary-600 text-white shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span>سنوي</span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  billingCycle === "yearly"
                    ? "bg-white/20 text-white"
                    : "bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300"
                }`}
              >
                وفر شهرين
              </span>
            </button>
          </div>
        </div>
      )}

      <div
        className={`grid grid-cols-1 md:grid-cols-2 ${
          compact ? "lg:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-5"
        } gap-6 items-stretch`}
      >
        {plans.map((plan) => {
          const isFeatured = !!(plan.featured || plan.highlight);
          const isCustom = !!plan.isCustomService;
          const price = isCustom
            ? "سعر مخصص"
            : plan.price !== undefined
            ? plan.price
            : billingCycle === "monthly"
            ? plan.priceMonthly
            : plan.priceYearly;

          return (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-2xl p-7 h-full transition-colors ${
                isFeatured
                  ? "bg-secondary-900 dark:bg-primary-950/80 text-white shadow-lg border-2 border-primary-500"
                  : isCustom
                  ? "border-2 border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 hover:border-amber-500 shadow-xs"
                  : plan.ultra
                  ? "border-2 border-warning-500/50 bg-warning-50/40 dark:bg-warning-500/5 hover:border-warning-500 shadow-xs"
                  : "border border-border-ui bg-surface hover:border-primary-400"
              }`}
            >
              {isFeatured && (
                <span className="absolute -top-3.5 right-6 bg-primary-600 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-xs">
                  الأكثر اختياراً
                </span>
              )}

              {plan.ultra && (
                <span className="absolute -top-3.5 right-6 bg-warning-500 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-xs">
                  {plan.badge || "كل المميزات"}
                </span>
              )}

              {isCustom && (
                <span className="absolute -top-3.5 right-6 bg-amber-500 text-white text-[11px] font-black px-3.5 py-1 rounded-full shadow-xs">
                  {plan.badge || "خدمة مخصصة"}
                </span>
              )}

              <h3 className="font-black text-lg">{plan.name}</h3>

              <div className="mt-3.5 mb-1.5 flex items-baseline gap-1.5">
                <span className={`${isCustom ? "text-2xl" : "text-4xl"} font-black tracking-tight`}>
                  {price}
                </span>
                <span
                  className={`text-xs font-bold ${
                    isFeatured
                      ? "text-white/70"
                      : isCustom
                      ? "text-amber-700 dark:text-amber-300"
                      : plan.ultra
                      ? "text-warning-600 dark:text-warning-400"
                      : "text-muted"
                  }`}
                >
                  {isCustom
                    ? "حسب المتطلبات"
                    : plan.price !== undefined
                    ? "مجاناً"
                    : "ج.م / " + (billingCycle === "monthly" ? "شهرياً" : "سنوياً")}
                </span>
              </div>

              <p
                className={`text-xs font-medium mb-6 ${
                  isFeatured ? "text-white/60" : "text-muted"
                }`}
              >
                {plan.desc}
              </p>

              <div className={`h-px mb-6 ${isFeatured ? "bg-white/10" : "bg-border-ui"}`}></div>

              <ul className="space-y-3 text-xs font-bold mb-8 flex-1">
                {plan.features.map((f: string) => (
                  <li key={f} className="flex items-start gap-2.5 leading-relaxed">
                    <span
                      className={`mt-0.5 w-4 h-4 shrink-0 rounded-full flex items-center justify-center ${
                        isFeatured
                          ? "bg-primary-600 text-white"
                          : isCustom
                          ? "bg-amber-500 text-white"
                          : plan.ultra
                          ? "bg-warning-500 text-white"
                          : "bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300"
                      }`}
                    >
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {plan.href.startsWith("http") ? (
                <a
                  href={plan.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block text-center py-3 rounded-xl font-bold text-sm transition-colors shadow-2xs border ${
                    isCustom
                      ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
                      : "border-border-ui bg-surface-hover hover:bg-primary-600 hover:text-white hover:border-primary-600 text-foreground"
                  }`}
                >
                  {plan.cta}
                </a>
              ) : (
                <Link
                  href={plan.href}
                  className={`block text-center py-3 rounded-xl font-bold text-sm transition-colors border shadow-2xs ${
                    isFeatured
                      ? "bg-primary-600 hover:bg-primary-500 text-white border-primary-600 shadow-xs"
                      : plan.ultra
                      ? "bg-warning-500 hover:bg-warning-600 text-white border-warning-500 shadow-xs"
                      : "border-border-ui bg-surface-hover hover:bg-primary-600 hover:text-white hover:border-primary-600 text-foreground"
                  }`}
                >
                  {plan.cta}
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {compact && (
        <div className="text-center pt-4">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 text-sm font-black text-primary-600 hover:text-primary-700 transition-colors"
          >
            <span>عرض مقارنة كافة الباقات والخدمات المخصصة بالتفصيل</span>
            <span aria-hidden="true">&larr;</span>
          </Link>
        </div>
      )}
    </div>
  );
}
