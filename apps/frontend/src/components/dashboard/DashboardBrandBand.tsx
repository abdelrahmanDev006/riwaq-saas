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
    <section className="overflow-hidden rounded-2xl sm:rounded-3xl border border-primary-900/60 bg-primary-950 p-6 sm:p-8 text-white shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-900/60 text-primary-300 text-xs font-bold border border-primary-800/40">
              {eyebrow}
            </span>
          )}
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">{title}</h1>
          {description && <p className="mt-2 text-sm text-primary-200/80 leading-relaxed max-w-2xl">{description}</p>}
        </div>
        {(actions || rangeControl) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {rangeControl}
            {actions}
          </div>
        )}
      </div>
      {metrics.length > 0 && <MetricStrip inverse items={metrics} className="mt-6 border-white/10" />}
    </section>
  );
}
