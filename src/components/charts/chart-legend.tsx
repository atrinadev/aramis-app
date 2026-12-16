import { cn } from "@/lib/cn";

export interface LegendItem {
  label: string;
  color: string;
  value?: string;
  shape?: "line" | "dot" | "square";
  dashed?: boolean;
}

export function ChartLegend({
  items,
  className,
  align = "center",
}: {
  items: LegendItem[];
  className?: string;
  align?: "start" | "center" | "end";
}) {
  return (
    <ul
      className={cn(
        "flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-fg2",
        align === "center" && "justify-center",
        align === "end" && "justify-end",
        className,
      )}
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          {item.shape === "dot" ? (
            <span className="size-2 rounded-full" style={{ background: item.color }} />
          ) : item.shape === "square" ? (
            <span className="size-2.5 rounded-[3px]" style={{ background: item.color }} />
          ) : (
            <span
              className="h-[3px] w-4 rounded-full"
              style={{
                background: item.dashed
                  ? `repeating-linear-gradient(90deg, ${item.color} 0 4px, transparent 4px 7px)`
                  : item.color,
              }}
            />
          )}
          <span>{item.label}</span>
          {item.value && <span className="font-bold text-fg">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}
