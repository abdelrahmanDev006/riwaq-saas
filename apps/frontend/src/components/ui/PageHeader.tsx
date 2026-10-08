import * as React from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}

const PageHeader = React.forwardRef<HTMLDivElement, PageHeaderProps>(
  ({ className, title, description, actions, ...props }, ref) => (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-border-ui pb-5 md:flex-row md:items-center",
        className
      )}
      ref={ref}
      {...props}
    >
      <div>
        <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {description && <div className="mt-2 text-base font-medium text-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 md:ms-auto">{actions}</div>}
    </div>
  )
);
PageHeader.displayName = "PageHeader";

export { PageHeader };
export default PageHeader;
