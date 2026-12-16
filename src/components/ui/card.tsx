import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/icons";

export function Card({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={cn("rounded-xl border border-line bg-card shadow-xs", className)}>
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  action,
  icon,
  className,
  dense = false,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: IconName;
  className?: string;
  dense?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3",
        dense ? "p-4 pb-3" : "px-5 pt-5 pb-4",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Icon name={icon} size={18} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-fg">{title}</h2>
          {description && <p className="mt-1 text-[13px] leading-5 text-mute">{description}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardContent({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-5 pb-5", className)}>{children}</div>;
}

export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 border-t border-line px-5 py-3.5",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Card with a standard header/content/footer layout. Most views use this.
 */
export function SectionCard({
  title,
  description,
  action,
  icon,
  children,
  footer,
  className,
  bodyClassName,
  headerClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: IconName;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col overflow-hidden", className)}>
      <CardHeader
        title={title}
        description={description}
        action={action}
        icon={icon}
        className={headerClassName}
      />
      <div className={cn("min-h-0 flex-1", bodyClassName)}>{children}</div>
      {footer && <CardFooter>{footer}</CardFooter>}
    </Card>
  );
}
