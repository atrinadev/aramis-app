"use client";

import { Dropdown } from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/format/dates";

/** Compact Jalali date-range trigger backed by a dropdown panel. */
export function DateRangeFilter({
  from,
  to,
  onChange,
}: {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
}) {
  const label =
    from || to ? `${from ? formatDate(from) : "…"} — ${to ? formatDate(to) : "…"}` : "بازه تاریخ";

  return (
    <Dropdown
      align="end"
      panelClassName="w-[360px] max-w-[calc(100vw-2rem)] p-3"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          className="inline-flex h-9 max-w-[210px] items-center gap-2 rounded-lg border border-fieldline bg-field px-3 text-[12px] text-fg2 transition hover:border-line-strong hover:text-fg"
        >
          <Icon name="calendar" size={15} className="shrink-0 text-soft" />
          <span className="truncate">{label}</span>
          <Icon name="down" size={13} className="shrink-0 text-soft" />
        </button>
      )}
    >
      {(close) => (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-fg2">فیلتر بازه تاریخ</span>
            {(from || to) && (
              <button
                type="button"
                onClick={() => onChange(null, null)}
                className="text-[11px] font-medium text-brand hover:underline"
              >
                پاک کردن
              </button>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] text-mute">از تاریخ</span>
            <DateField value={from} onChange={(iso) => onChange(iso, to)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] text-mute">تا تاریخ</span>
            <DateField value={to} onChange={(iso) => onChange(from, iso)} />
          </div>
          <div className="flex justify-end border-t border-line pt-2">
            <button
              type="button"
              onClick={close}
              className="rounded-lg bg-brand px-3 py-1.5 text-[12px] font-medium text-brand-fg transition hover:opacity-90"
            >
              اعمال
            </button>
          </div>
        </div>
      )}
    </Dropdown>
  );
}
