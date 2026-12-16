"use client";

import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/icons";

/* ------------------------------------------------------------------ */
/* Field wrapper                                                       */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  description,
  error,
  required,
  htmlFor,
  children,
  className,
}: {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="flex items-center gap-1 text-[13px] font-medium text-fg2"
        >
          {label}
          {required && <span className="text-bad">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-bad" role="alert">
          {error}
        </p>
      ) : (
        description && <p className="text-xs text-mute">{description}</p>
      )}
    </div>
  );
}

const control =
  "w-full rounded-lg border bg-field text-sm text-fg transition-colors placeholder:text-soft hover:border-line-strong focus:border-brand focus:bg-card focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";
const border = (invalid?: boolean) => (invalid ? "border-bad" : "border-fieldline");

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface TextInputProps extends Omit<ComponentProps<"input">, "size"> {
  invalid?: boolean;
  leadingIcon?: IconName;
  trailing?: ReactNode;
}

export function TextInput({ invalid, leadingIcon, trailing, className, ...rest }: TextInputProps) {
  if (!leadingIcon && !trailing) {
    return (
      <input
        className={cn(control, border(invalid), "h-10 px-3", className)}
        aria-invalid={invalid}
        {...rest}
      />
    );
  }
  return (
    <div className="relative">
      {leadingIcon && (
        <Icon
          name={leadingIcon}
          size={17}
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-soft"
        />
      )}
      <input
        className={cn(
          control,
          border(invalid),
          "h-10",
          leadingIcon ? "ps-9" : "ps-3",
          trailing ? "pe-10" : "pe-3",
          className,
        )}
        aria-invalid={invalid}
        {...rest}
      />
      {trailing && <div className="absolute end-2 top-1/2 -translate-y-1/2">{trailing}</div>}
    </div>
  );
}

export function Textarea({
  invalid,
  className,
  ...rest
}: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return (
    <textarea
      className={cn(
        control,
        border(invalid),
        "min-h-[110px] resize-y px-3 py-2.5 leading-6",
        className,
      )}
      aria-invalid={invalid}
      {...rest}
    />
  );
}

export type SelectOption = string | { value: string; label: string };

const normalise = (option: SelectOption) =>
  typeof option === "string" ? { value: option, label: option } : option;

export interface SelectProps extends Omit<ComponentProps<"select">, "children" | "size"> {
  options: SelectOption[];
  placeholder?: string;
  invalid?: boolean;
}

export function Select({ options, placeholder, invalid, className, value, ...rest }: SelectProps) {
  const empty = value === undefined || value === null || value === "";
  return (
    <div className="relative">
      <select
        value={value}
        className={cn(
          control,
          border(invalid),
          "h-10 cursor-pointer appearance-none ps-3 pe-9",
          empty && placeholder ? "text-soft" : "text-fg",
          className,
        )}
        aria-invalid={invalid}
        {...rest}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => {
          const { value: optionValue, label } = normalise(option);
          return (
            <option key={optionValue} value={optionValue}>
              {label}
            </option>
          );
        })}
      </select>
      <Icon
        name="down"
        size={15}
        className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-soft"
      />
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "جستجو…",
  className,
  ...rest
}: Omit<ComponentProps<"input">, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <TextInput
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      leadingIcon="search"
      className={cn("h-9", className)}
      trailing={
        value ? (
          <button
            type="button"
            aria-label="پاک کردن جستجو"
            onClick={() => onChange("")}
            className="flex size-6 items-center justify-center rounded-md text-soft transition hover:bg-field hover:text-fg"
          >
            <Icon name="x" size={14} />
          </button>
        ) : undefined
      }
      {...rest}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export function Checkbox({
  label,
  description,
  className,
  ...rest
}: Omit<ComponentProps<"input">, "type"> & {
  label?: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <label
      htmlFor={rest.id ?? id}
      className={cn("group flex cursor-pointer items-start gap-2.5", className)}
    >
      <input
        id={rest.id ?? id}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-fieldline accent-[var(--brand)]"
        {...rest}
      />
      {(label || description) && (
        <span className="flex flex-col gap-0.5">
          {label && <span className="text-sm text-fg">{label}</span>}
          {description && <span className="text-xs text-mute">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function Radio({
  label,
  className,
  ...rest
}: Omit<ComponentProps<"input">, "type"> & { label?: ReactNode; className?: string }) {
  const id = useId();
  return (
    <label
      htmlFor={rest.id ?? id}
      className={cn("flex cursor-pointer items-center gap-2.5", className)}
    >
      <input
        id={rest.id ?? id}
        type="radio"
        className="size-4 cursor-pointer accent-[var(--brand)]"
        {...rest}
      />
      {label && <span className="text-sm text-fg">{label}</span>}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex items-start justify-between gap-4",
        disabled ? "opacity-60" : "cursor-pointer",
      )}
    >
      {(label || description) && (
        <span className="flex flex-col gap-0.5">
          {label && <span className="text-sm font-medium text-fg">{label}</span>}
          {description && <span className="text-xs text-mute">{description}</span>}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors",
          checked ? "bg-brand" : "bg-line-strong",
        )}
      >
        <span
          className={cn(
            "pointer-events-none block size-5 rounded-full bg-white shadow-sm transition-transform",
            checked ? "-translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Layout helpers                                                      */
/* ------------------------------------------------------------------ */

export function FormGrid({
  columns = 3,
  children,
  className,
}: {
  columns?: 1 | 2 | 3;
  children: ReactNode;
  className?: string;
}) {
  const cols = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 xl:grid-cols-3" }[columns];
  return <div className={cn("grid grid-cols-1 gap-x-5 gap-y-4", cols, className)}>{children}</div>;
}
