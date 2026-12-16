"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui";
import { navigationForRole } from "@/lib/navigation";
import { roleLabel } from "@/lib/auth/types";
import type { Session } from "@/lib/auth/types";
import { Logo } from "./logo";

const isActive = (path: string, href: string) =>
  href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);

export function Sidebar({
  session,
  path,
  collapsed = false,
  onToggle,
  onNavigate,
  className,
}: {
  session: Session;
  path: string;
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  className?: string;
}) {
  const groups = navigationForRole(session.role);

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-e border-line bg-card",
        collapsed ? "w-[76px]" : "w-[268px]",
        "transition-[width] duration-200",
        className,
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-line",
          collapsed ? "justify-center px-2" : "px-4",
        )}
      >
        <Link href="/" aria-label="آرامیس" className="rounded-lg">
          <Logo compact={collapsed} />
        </Link>
      </div>

      <nav aria-label="منوی اصلی" className="scrollbar-slim flex-1 overflow-y-auto px-2.5 py-3">
        {groups.map((group) => (
          <div key={group.id} className="flex flex-col gap-0.5 py-2">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10.5px] font-medium tracking-wide text-soft">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const active = isActive(path, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg py-2 text-[13px] font-medium transition-colors",
                    collapsed ? "justify-center px-2" : "px-2.5",
                    active ? "bg-brand-soft text-brand" : "text-fg2 hover:bg-field hover:text-fg",
                  )}
                >
                  {active && !collapsed && (
                    <span
                      className="absolute inset-y-1.5 -end-2.5 w-1 rounded-s-full bg-brand"
                      aria-hidden
                    />
                  )}
                  <Icon
                    name={item.icon}
                    size={18}
                    className={active ? "text-brand" : "text-soft group-hover:text-fg2"}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-2 border-t border-line p-2.5">
        {!collapsed && (
          <div className="flex items-center gap-2.5 rounded-xl bg-page px-2.5 py-2.5">
            <Avatar name={session.user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium text-fg">{session.user.name}</p>
              <p className="truncate text-[10.5px] text-mute">{roleLabel(session.role)}</p>
            </div>
          </div>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-mute transition hover:bg-field hover:text-fg",
              collapsed && "justify-center px-2",
            )}
          >
            <Icon name={collapsed ? "right" : "left"} size={16} />
            {!collapsed && <span>جمع کردن منو</span>}
          </button>
        )}
      </div>
    </aside>
  );
}
