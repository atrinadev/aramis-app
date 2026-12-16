import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icons";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav
      aria-label="مسیر صفحه"
      className={cn("flex items-center gap-1 text-[12px] text-mute", className)}
    >
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-1">
            {item.href && !last ? (
              <Link href={item.href} className="rounded transition hover:text-fg">
                {item.label}
              </Link>
            ) : (
              <span className={last ? "text-fg2" : undefined}>{item.label}</span>
            )}
            {!last && <Icon name="left" size={13} className="text-soft" />}
          </span>
        );
      })}
    </nav>
  );
}

export function PageHeader({
  title,
  description,
  breadcrumb,
  actions,
  meta,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  breadcrumb?: Crumb[];
  actions?: ReactNode;
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex w-full flex-wrap items-start justify-between gap-x-6 gap-y-4", className)}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        {breadcrumb && breadcrumb.length > 0 && <Breadcrumbs items={breadcrumb} className="mb-1" />}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-[22px] font-bold tracking-tight text-fg sm:text-[26px]">{title}</h1>
          {meta}
        </div>
        {description && <p className="max-w-3xl text-[13px] leading-6 text-mute">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
