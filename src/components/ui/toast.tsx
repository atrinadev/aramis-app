"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/icons";
import {
  dismissToast,
  getToasts,
  subscribeToasts,
  type ToastItem,
  type ToastTone,
} from "@/lib/toast-store";

const TONE_STYLES: Record<ToastTone, { tile: string; bar: string; icon: IconName }> = {
  default: { tile: "bg-fg text-card", bar: "bg-fg", icon: "info" },
  success: { tile: "bg-ok-soft text-ok", bar: "bg-ok", icon: "checkCircle" },
  error: { tile: "bg-bad-soft text-bad", bar: "bg-bad", icon: "alert" },
  warning: { tile: "bg-warn-soft text-warn", bar: "bg-warn", icon: "alert" },
  info: { tile: "bg-info-soft text-info", bar: "bg-info", icon: "info" },
};

function ToastCard({ item }: { item: ToastItem }) {
  const tone = TONE_STYLES[item.tone];
  return (
    <div
      role="status"
      className="animate-pop relative w-full overflow-hidden rounded-2xl border border-line/80 bg-card/90 shadow-[0_18px_44px_-18px_rgba(16,24,40,0.35),0_2px_8px_rgba(16,24,40,0.06)] backdrop-blur-xl"
    >
      <div className="flex items-start gap-3 px-3.5 py-3.5">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone.tile)}>
          <Icon name={tone.icon} size={18} />
        </span>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-[13px] font-semibold leading-5 text-fg">{item.message}</p>
          {item.description && (
            <p className="mt-0.5 text-[12px] leading-5 text-mute">{item.description}</p>
          )}
        </div>

        <button
          type="button"
          aria-label="بستن اعلان"
          onClick={() => dismissToast(item.id)}
          className="-me-1 -mt-1 rounded-lg p-1.5 text-soft transition hover:bg-field hover:text-fg"
        >
          <Icon name="x" size={14} />
        </button>
      </div>

      {item.duration > 0 && (
        <div className="h-0.5 w-full bg-transparent">
          <div
            className={cn("h-full w-full origin-right rounded-full", tone.bar)}
            style={{ animation: `toast-progress ${item.duration}ms linear forwards` }}
          />
        </div>
      )}
    </div>
  );
}

export function ToastViewport() {
  const items = useSyncExternalStore(subscribeToasts, getToasts, getToasts);
  if (items.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:end-5 sm:bottom-5 sm:items-end"
    >
      <div className="pointer-events-auto flex w-full max-w-[380px] flex-col gap-2">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
