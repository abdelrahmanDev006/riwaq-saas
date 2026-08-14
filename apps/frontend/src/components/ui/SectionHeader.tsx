import * as React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}

const SectionHeader = React.forwardRef<HTMLDivElement, SectionHeaderProps>(
  ({ className, title, description, actions, badge, ...props }, ref) => (
    <div
      className={cn(
        "mb-6 flex flex-col gap-3 border-b border-border-ui/60 pb-4 md:flex-row md:items-center md:justify-between",
        className
      )}
      ref={ref}
      {...props}
    >
      <div>
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-black text-foreground md:text-2xl">{title}</h2>
          {badge}
        </div>
        {description && <p className="mt-1 text-xs font-medium text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  )
);
SectionHeader.displayName = "SectionHeader";

export { SectionHeader };
export default SectionHeader;
