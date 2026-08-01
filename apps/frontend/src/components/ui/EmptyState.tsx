import * as React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ className, title, description, icon, action, ...props }, ref) => (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-sm",
        className
      )}
      ref={ref}
      {...props}
    >
      {icon && <div className="mb-4 text-slate-300">{icon}</div>}
      <h3 className="text-lg font-black text-slate-900">{title}</h3>
      {description && <p className="mt-2 max-w-xs text-xs font-medium text-slate-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
);
EmptyState.displayName = "EmptyState";

export { EmptyState };
export default EmptyState;
