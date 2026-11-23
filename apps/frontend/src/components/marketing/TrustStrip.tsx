import { ArrowLeft, BadgeCheck, BookOpen, CalendarDays, ReceiptText, Users, Wallet, type LucideIcon } from "lucide-react";
import { MetricStrip } from "@/components/ui/MetricStrip";

export const defaultTrustStats = [
  { value: "7 أيام", label: "تجربة مجانية بمزايا أعلى باقة", icon: CalendarDays },
  { value: "20 دورة", label: "تقدر تعرضها للبيع في التجربة", icon: BookOpen },
  { value: "1,000 طالب", label: "الحد الأقصى للتسجيل في التجربة", icon: Users },
  { value: "0%", label: "عمولة رواق على تحويلات الطلاب ليك", icon: Wallet },
];

const paymentSteps = [
  { label: "الطالب يحوّل لك على إنستا باي أو المحفظة", icon: Wallet },
  { label: "الطالب يرفع الإيصال وتراجعه", icon: ReceiptText },
  { label: "الطالب يشوف اللي اشتراه بعد موافقتك", icon: BadgeCheck },
];

export interface TrustStripProps {
  stats?: { value: string; label: string; icon?: LucideIcon }[];
}

export function TrustStrip({ stats = defaultTrustStats }: TrustStripProps) {
  return (
    <section aria-label="التجربة والتحصيل" className="border-b border-border-ui bg-surface py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-5 sm:px-6">
        <MetricStrip
          ariaLabel="مزايا التجربة والتحصيل"
          className="grid-cols-2 gap-x-4 divide-y-0 sm:divide-x-0 lg:grid-cols-4 [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-border-ui lg:[&>*:nth-child(n+3)]:border-t-0 lg:[&>*+*]:border-s lg:[&>*+*]:border-border-ui"
          items={stats.map(({ value, label, icon: Icon }) => ({
            value: <bdi>{value}</bdi>,
            label,
            icon: Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-primary-600 dark:text-primary-400" />,
          }))}
        />

        <div className="flex flex-col gap-3 pt-5 lg:flex-row lg:items-baseline lg:gap-x-7">
          <h2 className="shrink-0 text-sm font-extrabold text-foreground">إزاي بتستلم فلوسك؟</h2>
          <ol className="flex flex-col gap-2.5 text-sm leading-relaxed text-muted sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
            {paymentSteps.map(({ label, icon: Icon }, index) => (
              <li key={label} className="flex items-center gap-2">
                {index > 0 && <ArrowLeft aria-hidden="true" className="me-1 hidden size-3.5 shrink-0 sm:block" />}
                <Icon aria-hidden="true" className="size-4 shrink-0 text-primary-600 dark:text-primary-400" />
                <span>{label}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
