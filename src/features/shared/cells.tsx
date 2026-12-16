import type { ReactNode } from "react";
import { Avatar } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime, formatTime } from "@/lib/format/dates";
import { formatMoney } from "@/lib/format/numbers";

/** Avatar + name (+ optional secondary line) used across list tables. */
export function PersonCell({
  name,
  meta,
  avatar = true,
}: {
  name: string;
  meta?: ReactNode;
  avatar?: boolean;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {avatar && <Avatar name={name} size="xs" />}
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-fg">{name}</span>
        {meta && <span className="truncate text-[11px] text-mute">{meta}</span>}
      </span>
    </span>
  );
}

export function DateCell({ value, time = false }: { value: string | null; time?: boolean }) {
  if (!value) return <span className="text-soft">—</span>;
  return (
    <span className="whitespace-nowrap">{time ? formatDateTime(value) : formatDate(value)}</span>
  );
}

export function TimeCell({ value }: { value: string }) {
  return <span className="whitespace-nowrap tabular">{formatTime(value)}</span>;
}

export function MoneyCell({
  value,
  tone = "default",
  unit = false,
}: {
  value: number;
  tone?: "default" | "positive" | "negative";
  unit?: boolean;
}) {
  return (
    <span
      className={cn(
        "whitespace-nowrap font-medium tabular",
        tone === "positive" && "text-ok",
        tone === "negative" && "text-bad",
        tone === "default" && "text-fg",
      )}
    >
      {formatMoney(value, { unit })}
    </span>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <span className="text-mute">{children}</span>;
}
