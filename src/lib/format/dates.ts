import { toJalali, fromJalali } from "./jalali";
import { fa } from "./numbers";

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

export const WEEKDAYS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO string for an ISO-like API payload. */
export type ISODateString = string;

export function toISO(date: Date): ISODateString {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}:00`;
}

export function parseISO(value: ISODateString): Date {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function atTime(date: Date, hours: number, minutes = 0): Date {
  const d = new Date(date);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

/** Builds an ISO timestamp from a Jalali calendar date. */
export function fromJalaliISO(
  jy: number,
  jm: number,
  jd: number,
  hour = 12,
  minute = 0,
): ISODateString {
  return toISO(fromJalali(jy, jm, jd, hour, minute));
}

/** `۲۱ شهریور ۱۴۰۵` */
export function formatDate(value: ISODateString | Date): string {
  const { jy, jm, jd } = toJalali(value instanceof Date ? value : parseISO(value));
  return `${fa(jd)} ${JALALI_MONTHS[jm - 1]} ${fa(jy)}`;
}

/** `۱۴۰۵/۰۶/۲۱` */
export function formatDateNumeric(value: ISODateString | Date): string {
  const d = value instanceof Date ? value : parseISO(value);
  const { jy, jm, jd } = toJalali(d);
  return `${fa(jy)}/${fa(pad(jm))}/${fa(pad(jd))}`;
}

/** `۹:۳۰ صبح` */
export function formatTime(value: ISODateString | Date): string {
  const d = value instanceof Date ? value : parseISO(value);
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const period = hours < 12 ? "صبح" : "عصر";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${fa(h12)}:${fa(pad(minutes))} ${period}`;
}

/** `۲۱ شهریور ۱۴۰۵ - ۹:۳۰ صبح` */
export function formatDateTime(value: ISODateString | Date): string {
  return `${formatDate(value)} - ${formatTime(value)}`;
}

export function formatWeekday(value: ISODateString | Date): string {
  const d = value instanceof Date ? new Date(value) : parseISO(value);
  return WEEKDAYS[d.getDay()];
}

/** `امروز` / `فردا` / `دیروز` for near dates, otherwise a short date. */
export function formatRelativeDay(value: ISODateString | Date): string {
  const d = value instanceof Date ? new Date(value) : parseISO(value);
  const a = new Date(d);
  a.setHours(0, 0, 0, 0);
  const b = startOfToday();
  const diff = Math.round((a.getTime() - b.getTime()) / 86_400_000);
  if (diff === 0) return "امروز";
  if (diff === 1) return "فردا";
  if (diff === -1) return "دیروز";
  return formatDate(a);
}

export function isSameDay(a: ISODateString | Date, b: ISODateString | Date): boolean {
  const da = a instanceof Date ? a : parseISO(a);
  const db = b instanceof Date ? b : parseISO(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

/** Inclusive local-day check used by financial date-range filters. */
export function isInDateRange(
  value: ISODateString | Date,
  from?: ISODateString | null,
  to?: ISODateString | null,
): boolean {
  const time = (value instanceof Date ? value : parseISO(value)).getTime();
  if (Number.isNaN(time)) return false;
  if (from) {
    const start = parseISO(from);
    start.setHours(0, 0, 0, 0);
    if (time < start.getTime()) return false;
  }
  if (to) {
    const end = parseISO(to);
    end.setHours(23, 59, 59, 999);
    if (time > end.getTime()) return false;
  }
  return true;
}

/** Long, human friendly "today" label used in page headers. */
export function todayLabel(): string {
  const now = new Date();
  return `${formatWeekday(now)} ${formatDate(now)}`;
}

/** Age in years from a birth date. */
export function ageFrom(value: ISODateString): number | null {
  const birth = parseISO(value);
  if (!value) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}
