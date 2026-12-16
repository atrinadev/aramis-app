import type { Kpi } from "@/lib/api/types";
import { formatCompact, formatMoney, formatNumber, formatPercent } from "@/lib/format/numbers";

export function formatKpiValue(kpi: Pick<Kpi, "value" | "format">): string {
  switch (kpi.format) {
    case "money-compact":
      return formatCompact(kpi.value);
    case "percent":
      return formatPercent(kpi.value);
    default:
      return formatNumber(kpi.value);
  }
}

export function formatKpiUnit(kpi: Pick<Kpi, "format">): string {
  return kpi.format === "money-compact" ? "تومان" : "";
}

export function formatDelta(value: number | null): string {
  if (value === null) return "—";
  const numeric = Math.abs(value).toFixed(1).replace(".0", "").replace(".", "٫");
  return formatPercent(Number(numeric));
}

/** Money is shown with unit outside the compact value for tighter KPI cards. */
export function formatMoneyCell(value: number): string {
  return formatMoney(value);
}
