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
        "flex flex-col items-center justify-center px-4 py-12 text-center",
        className
      )}
      ref={ref}
      {...props}
    >
      {icon && <div aria-hidden="true" className="mb-4 text-muted">{icon}</div>}
      <h3 className="text-lg font-black text-foreground">{title}</h3>
      {description && <p className="mt-2 max-w-xs text-xs font-medium text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
);
EmptyState.displayName = "EmptyState";

export { EmptyState };
export default EmptyState;
