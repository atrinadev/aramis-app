import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";

/** Small trend chip: green up / red down / neutral. */
export function ArrowTrend({ value, className }: { value: number | null; className?: string }) {
  if (value === null) return <span className={cn("text-[11px] text-mute", className)}>—</span>;

  const positive = value >= 0;
  const formatted = Math.abs(value).toFixed(1).replace(".0", "").replace(".", "٫");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular",
        positive ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad",
        className,
      )}
    >
      <Icon name={positive ? "trendUp" : "trendDown"} size={12} />
      {formatted}٪
    </span>
  );
}
