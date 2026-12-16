import type { SmsRecurrence, SmsRecurrenceUnit } from "@/lib/api/types";
import { fa } from "./numbers";

/** The Persian week starts on Saturday. */
export const SMS_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

export const SMS_RECURRENCE_UNITS: { value: SmsRecurrenceUnit; label: string }[] = [
  { value: "daily", label: "هر روز" },
  { value: "weekly", label: "هفتگی" },
  { value: "monthly", label: "ماهانه" },
];

export const SMS_WEEKDAY_OPTIONS = SMS_WEEKDAYS.map((label, value) => ({
  value: String(value),
  label: `هر ${label}`,
}));

export const SMS_MONTH_DAY_OPTIONS = Array.from({ length: 31 }, (_, index) => ({
  value: String(index + 1),
  label: `روز ${fa(index + 1)}`,
}));

export const SMS_HOUR_OPTIONS = Array.from({ length: 15 }, (_, index) => {
  const hour = index + 7;
  return { value: String(hour).padStart(2, "0"), label: fa(String(hour).padStart(2, "0")) };
});

export const SMS_MINUTE_OPTIONS = ["00", "15", "30", "45"].map((minute) => ({
  value: minute,
  label: fa(minute),
}));

/** `{ unit: "weekly", weekday: 2, time: "09:00" }` → «هر دوشنبه ساعت ۰۹:۰۰». */
export function recurrenceLabel(recurrence: SmsRecurrence | null | undefined): string {
  if (!recurrence) return "بدون زمان‌بندی";
  const time = `ساعت ${fa(recurrence.time)}`;
  if (recurrence.unit === "daily") return `هر روز ${time}`;
  if (recurrence.unit === "weekly") {
    const weekday = SMS_WEEKDAYS[recurrence.weekday ?? 0] ?? SMS_WEEKDAYS[0];
    return `هر ${weekday} ${time}`;
  }
  return `روز ${fa(recurrence.monthDay ?? 1)} هر ماه ${time}`;
}
