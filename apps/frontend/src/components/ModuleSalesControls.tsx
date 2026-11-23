"use client";

interface ModuleSalesControlsProps {
  isIndependentlyPurchasable: boolean;
  price: number | string | null;
  onChange: (next: { isIndependentlyPurchasable: boolean; price: number | null }) => void;
}

export default function ModuleSalesControls({ isIndependentlyPurchasable, price, onChange }: ModuleSalesControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary-500/20 bg-primary-500/5 px-4 py-3">
      <label className="flex items-center gap-2 text-sm font-bold text-foreground">
        <input
          type="checkbox"
          checked={isIndependentlyPurchasable}
          onChange={(event) => onChange({ isIndependentlyPurchasable: event.target.checked, price: price == null ? null : Number(price) })}
        />
        إتاحة شراء الوحدة كاملة
      </label>
      {isIndependentlyPurchasable && (
        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
          السعر
          <input
            type="number"
            min="1"
            step="0.01"
            required
            dir="ltr"
            value={price ?? ""}
            onChange={(event) => onChange({ isIndependentlyPurchasable: true, price: event.target.value === "" ? null : Number(event.target.value) })}
            className="w-24 rounded-lg border border-border-ui bg-surface px-2 py-1.5 font-mono text-foreground"
            aria-label="سعر الوحدة بالجنيه"
          />
          ج.م
        </label>
      )}
      <span className="basis-full text-[11px] text-muted">الشراء يفتح كل دروس واختبارات الوحدة، بما فيها ما يُضاف لها لاحقاً.</span>
    </div>
  );
}
