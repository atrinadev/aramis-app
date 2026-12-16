const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Convert Latin digits inside a value to Persian digits. */
export function fa(value: string | number): string {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/** Convert Persian/Arabic digits inside a value to Latin digits. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function formatNumber(value: number): string {
  return fa(new Intl.NumberFormat("en-US").format(value).replace(/,/g, "٬"));
}

/** Toman amount → `۱۲٬۵۰۰٬۰۰۰ تومان`. */
export function formatMoney(
  value: number,
  opts: { unit?: boolean; compact?: boolean } = {},
): string {
  const { unit = true, compact = false } = opts;
  const body = compact ? formatCompact(value) : formatNumber(value);
  return unit ? `${body} تومان` : body;
}

/** 18_400_000 → `۱۸٫۴ میلیون` */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${fa(trimZero(value / 1_000_000_000))} میلیارد`;
  if (abs >= 1_000_000) return `${fa(trimZero(value / 1_000_000))} میلیون`;
  if (abs >= 1_000) return `${fa(trimZero(value / 1_000))} هزار`;
  return formatNumber(value);
}

export function trimZero(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", "٫");
}

/** `۱۲٫۵٪` */
export function formatPercent(value: number, fractionDigits = 0): string {
  return `${fa(value.toFixed(fractionDigits).replace(".", "٫"))}٪`;
}
