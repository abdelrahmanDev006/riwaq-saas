import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    return (
      <div className={cn("space-y-1.5", className)}>
        {label && (
          <label htmlFor={textareaId} className="block text-xs font-bold text-slate-700">
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          className={cn(
            "w-full rounded-xl border bg-slate-50 p-4 text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:border-primary-600 focus:bg-white focus:outline-none disabled:opacity-50",
            error ? "border-danger-300 focus:border-danger-500" : "border-slate-200"
          )}
          ref={ref}
          {...props}
        />
        {hint && !error && <p className="text-[11px] font-medium text-slate-400">{hint}</p>}
        {error && <p className="text-[11px] font-bold text-danger-600">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
export default Textarea;
