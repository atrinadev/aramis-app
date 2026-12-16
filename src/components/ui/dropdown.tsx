"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/icons";

export function Dropdown({
  trigger,
  children,
  align = "end",
  className,
  panelClassName,
  ariaLabel,
}: {
  trigger: (props: {
    onClick: () => void;
    "aria-expanded": boolean;
    "aria-haspopup": "menu";
    id: string;
  }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end";
  className?: string;
  panelClassName?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerId = useId();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      {trigger({
        onClick: () => setOpen((value) => !value),
        id: triggerId,
        "aria-expanded": open,
        "aria-haspopup": "menu",
      })}
      {open && (
        <div
          role="menu"
          aria-label={ariaLabel}
          className={cn(
            "animate-pop absolute top-full z-50 mt-2 min-w-[220px] overflow-hidden rounded-xl border border-line bg-card p-1.5 shadow-md",
            align === "end" ? "end-0" : "start-0",
            panelClassName,
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

export function DropdownItem({
  icon,
  label,
  description,
  onClick,
  tone = "default",
  href,
}: {
  icon?: IconName;
  label: ReactNode;
  description?: ReactNode;
  onClick?: () => void;
  tone?: "default" | "danger";
  href?: string;
}) {
  const className = cn(
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start transition",
    tone === "danger" ? "text-bad hover:bg-bad-soft" : "text-fg2 hover:bg-field hover:text-fg",
  );
  const content = (
    <>
      {icon && <Icon name={icon} size={17} className="shrink-0" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-medium">{label}</span>
        {description && <span className="truncate text-[11px] text-mute">{description}</span>}
      </span>
    </>
  );

  if (href) {
    return (
      <a href={href} role="menuitem" className={className} onClick={onClick}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" role="menuitem" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

export function DropdownSeparator() {
  return <div className="my-1 h-px bg-line" />;
}

export function DropdownLabel({ children }: { children: ReactNode }) {
  return <p className="px-3 pt-2 pb-1 text-[11px] font-medium text-soft">{children}</p>;
}
