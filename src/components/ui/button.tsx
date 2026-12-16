import Link from "next/link";
import type { ComponentProps, MouseEventHandler, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/icons";
import { Spinner } from "./feedback";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "soft"
  | "link";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-brand-fg shadow-xs hover:bg-brand-strong active:brightness-95",
  secondary: "bg-sec text-fg2 hover:bg-line/70 active:brightness-95",
  outline:
    "border border-line-strong bg-card text-fg2 hover:border-brand/40 hover:bg-brand-soft hover:text-brand",
  ghost: "text-fg2 hover:bg-field hover:text-fg",
  danger: "bg-bad-soft text-bad hover:brightness-95",
  soft: "bg-brand-soft text-brand hover:brightness-95",
  link: "text-brand underline-offset-4 hover:underline",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-[13px]",
  md: "h-10 gap-2 rounded-lg px-4 text-sm",
  lg: "h-11 gap-2 rounded-xl px-5 text-[15px]",
  icon: "size-10 rounded-lg",
};

export interface ButtonProps extends Omit<ComponentProps<"button">, "ref" | "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconEnd?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
  href?: string;
  children?: ReactNode;
}

export function buttonStyles({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}) {
  return cn(
    "inline-flex select-none items-center justify-center font-medium whitespace-nowrap transition-[background-color,color,border-color,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-50",
    SIZES[size],
    VARIANTS[variant],
    fullWidth && "w-full",
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  icon,
  iconEnd,
  loading = false,
  fullWidth = false,
  href,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const classes = buttonStyles({ variant, size, fullWidth, className });
  const iconSize = size === "sm" ? 15 : 17;

  const content = (
    <>
      {loading ? <Spinner size={iconSize} /> : icon ? <Icon name={icon} size={iconSize} /> : null}
      {children}
      {iconEnd && !loading ? <Icon name={iconEnd} size={iconSize} /> : null}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={classes}
        onClick={rest.onClick as unknown as MouseEventHandler<HTMLAnchorElement>}
        aria-disabled={disabled || loading}
        tabIndex={disabled ? -1 : undefined}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type={rest.type ?? "button"}
      className={classes}
      disabled={disabled || loading}
      {...rest}
    >
      {content}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, "size" | "icon" | "children"> {
  icon: IconName;
  label: string;
  size?: "sm" | "md" | "lg";
}

const ICON_SIZES = {
  sm: "size-8 rounded-lg",
  md: "size-10 rounded-lg",
  lg: "size-11 rounded-xl",
} as const;

export function IconButton({
  icon,
  label,
  size = "md",
  variant = "ghost",
  className,
  ...rest
}: IconButtonProps) {
  return (
    <Button
      variant={variant}
      aria-label={label}
      title={label}
      className={cn(ICON_SIZES[size], "p-0", className)}
      {...rest}
    >
      <Icon name={icon} size={size === "sm" ? 16 : 19} />
    </Button>
  );
}
