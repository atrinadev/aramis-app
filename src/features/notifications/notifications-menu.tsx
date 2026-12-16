"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { formatDate } from "@/lib/format/dates";
import { notificationsApi } from "./api";
import { Dropdown, DropdownLabel } from "@/components/ui";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { EmptyState, Skeleton } from "@/components/ui";

export function NotificationsMenu() {
  const { data, isLoading } = useQuery("notifications", () => notificationsApi.list());
  const markRead = useMutation(notificationsApi.markRead, { invalidate: "notifications" });

  const items = data?.items ?? [];
  const unread = items.filter((item) => !item.readAt).length;

  return (
    <Dropdown
      align="end"
      ariaLabel="اعلان‌ها"
      panelClassName="w-[330px] p-0"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`اعلان‌ها${unread ? ` (${unread} خوانده‌نشده)` : ""}`}
          className="relative flex size-10 items-center justify-center rounded-lg text-fg2 transition hover:bg-field hover:text-fg"
        >
          <Icon name="bell" size={19} />
          {unread > 0 && (
            <span className="absolute top-2 end-2 flex min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <p className="text-sm font-bold text-fg">اعلان‌ها</p>
            {unread > 0 && <span className="text-[11px] text-mute">{unread} مورد جدید</span>}
          </div>
          <div className="max-h-[320px] overflow-y-auto border-t border-line p-1.5">
            {isLoading && (
              <div className="flex flex-col gap-2 p-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            )}
            {!isLoading && items.length === 0 && <EmptyState title="اعلانی وجود ندارد" compact />}
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!item.readAt) markRead.run(item.id);
                  close();
                }}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-start transition hover:bg-field"
              >
                <span
                  className={cn(
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    item.readAt ? "bg-soft/40" : "bg-brand",
                  )}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={cn(
                      "text-[12.5px] leading-5",
                      item.readAt ? "text-fg2" : "font-medium text-fg",
                    )}
                  >
                    {item.title}
                  </span>
                  <span className="truncate text-[11px] text-mute">{item.description}</span>
                  <span className="text-[10.5px] text-soft">{formatDate(item.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
          <DropdownLabel>اعلان‌ها پس از اتصال به سرور بلادرنگ می‌شوند.</DropdownLabel>
        </>
      )}
    </Dropdown>
  );
}
