import { Card } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { cn } from "@/lib/cn";

const TONES = {
  brand: "bg-brand-soft text-brand",
  success: "bg-ok-soft text-ok",
  warning: "bg-warn-soft text-warn",
  info: "bg-info-soft text-info",
  danger: "bg-bad-soft text-bad",
  violet: "bg-[var(--tint)] text-[var(--chart-4)]",
} as const;

/** Small KPI block used by the doctor, patient and reception dashboards. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
  loading = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: IconName;
  tone?: keyof typeof TONES;
  loading?: boolean;
}) {
  return (
    <Card className="flex min-w-0 items-start gap-3 p-4">
      <span
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", TONES[tone])}
      >
        <Icon name={icon} size={19} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[12px] text-mute">{label}</span>
        {loading ? (
          <span className="mt-1 block h-6 w-20 animate-pulse rounded bg-sec" />
        ) : (
          <span className="truncate text-[21px] font-bold leading-7 text-fg tabular">{value}</span>
        )}
        {hint && !loading && <span className="truncate text-[11px] text-soft">{hint}</span>}
      </div>
    </Card>
  );
}
