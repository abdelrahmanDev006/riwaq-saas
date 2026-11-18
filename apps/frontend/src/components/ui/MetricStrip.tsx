import * as React from "react";
import { cn } from "@/lib/utils";

export type MetricTone = "neutral" | "positive" | "warning" | "danger";

export interface MetricItem {
  label: React.ReactNode;
  value: React.ReactNode;
  delta?: React.ReactNode;
  hint?: React.ReactNode;
  tone?: MetricTone;
  icon?: React.ReactNode;
}

export interface MetricStripProps extends React.HTMLAttributes<HTMLDivElement> {
  items: MetricItem[];
  ariaLabel?: string;
  inverse?: boolean;
  columns?: 2 | 3 | 4;
}

const toneClasses: Record<MetricTone, string> = {
  neutral: "text-muted",
  positive: "text-success-700 dark:text-success-400",
  warning: "text-warning-700 dark:text-warning-400",
  danger: "text-danger-700 dark:text-danger-400",
};

export function MetricValue({ item, inverse = false }: { item: MetricItem; inverse?: boolean }) {
  const tone = item.tone ?? "neutral";
  return (
    <div role="listitem" className="min-w-0 px-0 py-5 first:pe-0 sm:px-5 sm:first:pe-0">
      <div className={cn("flex items-center gap-2 text-xs font-bold", inverse ? "text-primary-50" : "text-muted")}>
        {item.icon}
        <span>{item.label}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <strong className={cn("text-2xl font-black tabular-nums tracking-tight", inverse && "text-white")}>{item.value}</strong>
        {item.delta && <span className={cn("text-xs font-black", inverse ? "text-primary-50" : toneClasses[tone])}>{item.delta}</span>}
      </div>
      {item.hint && <p className={cn("mt-1 text-[11px] font-medium", inverse ? "text-primary-50" : "text-muted")}>{item.hint}</p>}
    </div>
  );
}

export function MetricStrip({ items, ariaLabel = "ملخص الإحصائيات", inverse = false, columns = 4, className, ...props }: MetricStripProps) {
  const grid = columns === 2 ? "sm:grid-cols-2" : columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4";
  return (
    <div
      role="list"
      aria-label={ariaLabel}
      className={cn(
        "grid grid-cols-1 divide-y border-y",
        grid,
        inverse
          ? "divide-white/15 border-white/20 sm:divide-x sm:divide-x-reverse sm:divide-y-0"
          : "divide-border-ui border-border-ui sm:divide-x sm:divide-x-reverse sm:divide-y-0",
        className
      )}
      {...props}
    >
      {items.map((item, index) => <MetricValue key={index} item={item} inverse={inverse} />)}
    </div>
  );
}
