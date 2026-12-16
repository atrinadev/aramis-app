import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";

export function Logo({
  compact = false,
  inverse = false,
  className,
}: {
  compact?: boolean;
  inverse?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl shadow-xs",
          inverse ? "bg-white/15 text-white backdrop-blur" : "bg-brand text-brand-fg",
        )}
      >
        <Icon name="sparkles" size={19} />
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              "text-[15px] font-bold tracking-tight",
              inverse ? "text-white" : "text-fg",
            )}
          >
            آرامیس
          </span>
          <span className={cn("text-[10.5px]", inverse ? "text-white/65" : "text-mute")}>
            مدیریت هوشمند کلینیک
          </span>
        </span>
      )}
    </div>
  );
}
