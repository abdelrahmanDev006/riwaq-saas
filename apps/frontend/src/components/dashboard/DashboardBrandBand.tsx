import * as React from "react";
import { MetricItem, MetricStrip } from "@/components/ui/MetricStrip";

export interface DashboardBrandBandProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  rangeControl?: React.ReactNode;
  metrics?: MetricItem[];
}

export function DashboardBrandBand({
  eyebrow = "لوحة الأكاديمية",
  title,
  description,
  actions,
  rangeControl,
  metrics = [],
}: DashboardBrandBandProps) {
  return (
    <section className="overflow-hidden bg-primary-950 px-5 py-6 text-white sm:px-7 sm:py-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {eyebrow && <p className="text-xs font-black text-primary-300">{eyebrow}</p>}
          <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm text-primary-100">{description}</p>}
        </div>
        {(actions || rangeControl) && (
          <div className="flex flex-wrap items-center gap-3">
            {rangeControl}
            {actions}
          </div>
        )}
      </div>
      {metrics.length > 0 && <MetricStrip inverse items={metrics} className="mt-6" />}
    </section>
  );
}
