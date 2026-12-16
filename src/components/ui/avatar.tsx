import { cn } from "@/lib/cn";

const SIZES = {
  xs: "size-7 text-[11px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
  xl: "size-16 text-xl",
} as const;

const TONES = [
  "bg-brand-soft text-brand",
  "bg-ok-soft text-ok",
  "bg-warn-soft text-warn",
  "bg-info-soft text-info",
  "bg-[var(--tint)] text-[var(--chart-4)]",
  "bg-bad-soft text-bad",
];

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "؟";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
};

const toneFor = (name: string) => {
  const sum = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return TONES[sum % TONES.length];
};

export function Avatar({
  name,
  size = "md",
  className,
  square = false,
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
  square?: boolean;
}) {
  return (
    <span
      aria-hidden
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-bold",
        square ? "rounded-lg" : "rounded-full",
        SIZES[size],
        toneFor(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
