"use client";

import { useMemo } from "react";
import { toJalali, fromJalali, jalaliMonthLength } from "@/lib/format/jalali";
import { JALALI_MONTHS, toISO } from "@/lib/format/dates";
import { fa } from "@/lib/format/numbers";
import { Icon } from "@/components/icons";
import { Select } from "./field";

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * Jalali date (and optional time) picker built from native selects.
 * It is keyboard friendly everywhere and keeps the app in the Persian calendar
 * without shipping a heavy date-picker dependency.
 */
export function DateField({
  value,
  onChange,
  mode = "date",
  yearsBack = 100,
  invalid,
  className,
  id,
}: {
  value?: string | null;
  onChange: (iso: string) => void;
  mode?: "date" | "datetime";
  yearsBack?: number;
  invalid?: boolean;
  className?: string;
  id?: string;
}) {
  const parsed = useMemo(() => (value ? new Date(value) : null), [value]);
  const valid = Boolean(parsed && !Number.isNaN(parsed.getTime()));
  const safeDate = valid && parsed ? parsed : null;
  const jalali = safeDate ? toJalali(safeDate) : toJalali(new Date());

  const currentYear = toJalali(new Date()).jy;
  const years = useMemo(
    () => Array.from({ length: yearsBack + 1 }, (_, index) => currentYear - index),
    [currentYear, yearsBack],
  );
  const days = jalaliMonthLength(jalali.jy, jalali.jm);

  const emit = (next: {
    jy?: number;
    jm?: number;
    jd?: number;
    hour?: number;
    minute?: number;
  }) => {
    const jy = next.jy ?? jalali.jy;
    const jm = next.jm ?? jalali.jm;
    const maxDay = jalaliMonthLength(jy, jm);
    const jd = Math.min(next.jd ?? jalali.jd, maxDay);
    const hour = next.hour ?? safeDate?.getHours() ?? 9;
    const minute = next.minute ?? safeDate?.getMinutes() ?? 0;
    onChange(
      toISO(
        fromJalali(jy, jm, jd, mode === "datetime" ? hour : 12, mode === "datetime" ? minute : 0),
      ),
    );
  };

  const hours = Array.from({ length: 15 }, (_, index) => index + 7);
  const minutes = [0, 15, 30, 45];

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2" id={id}>
        <div className="w-[86px]">
          <Select
            aria-label="روز"
            value={valid ? String(jalali.jd) : ""}
            placeholder="روز"
            invalid={invalid}
            options={Array.from({ length: days }, (_, index) => ({
              value: String(index + 1),
              label: fa(index + 1),
            }))}
            onChange={(event) => emit({ jd: Number(event.target.value) })}
          />
        </div>
        <div className="w-[118px]">
          <Select
            aria-label="ماه"
            value={valid ? String(jalali.jm) : ""}
            placeholder="ماه"
            invalid={invalid}
            options={JALALI_MONTHS.map((month, index) => ({
              value: String(index + 1),
              label: month,
            }))}
            onChange={(event) => emit({ jm: Number(event.target.value) })}
          />
        </div>
        <div className="w-[96px]">
          <Select
            aria-label="سال"
            value={valid ? String(jalali.jy) : ""}
            placeholder="سال"
            invalid={invalid}
            options={years.map((year) => ({ value: String(year), label: fa(year) }))}
            onChange={(event) => emit({ jy: Number(event.target.value) })}
          />
        </div>

        {mode === "datetime" && (
          <>
            <span className="text-soft">-</span>
            <div className="w-[92px]">
              <Select
                aria-label="ساعت"
                value={safeDate ? pad(safeDate.getHours()) : ""}
                placeholder="ساعت"
                invalid={invalid}
                options={hours.map((hour) => ({ value: pad(hour), label: fa(hour) }))}
                onChange={(event) => emit({ hour: Number(event.target.value) })}
              />
            </div>
            <span className="text-soft">:</span>
            <div className="w-[92px]">
              <Select
                aria-label="دقیقه"
                value={safeDate ? pad(safeDate.getMinutes()) : ""}
                placeholder="دقیقه"
                invalid={invalid}
                options={minutes.map((minute) => ({ value: pad(minute), label: fa(pad(minute)) }))}
                onChange={(event) => emit({ minute: Number(event.target.value) })}
              />
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => onChange(toISO(new Date()))}
          className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-brand transition hover:bg-brand-soft"
        >
          <Icon name="calendar" size={14} />
          اکنون
        </button>
      </div>
    </div>
  );
}
