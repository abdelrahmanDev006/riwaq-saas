import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: { value: string; label: string }[];
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, id, options, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    return (
      <div className={cn("space-y-1.5", className)}>
        {label && (
          <label htmlFor={selectId} className="block text-xs font-bold text-slate-700">
            {label}
          </label>
        )}
        <select
          id={selectId}
          className={cn(
            "w-full rounded-xl border bg-slate-50 px-4 py-3 text-xs font-bold text-slate-900 focus:border-primary-600 focus:bg-white focus:outline-none disabled:opacity-50",
            error ? "border-danger-300 focus:border-danger-500" : "border-slate-200"
          )}
          ref={ref}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {hint && !error && <p className="text-[11px] font-medium text-slate-400">{hint}</p>}
        {error && <p className="text-[11px] font-bold text-danger-600">{error}</p>}
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
export default Select;
