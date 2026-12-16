"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icons";
import { Avatar } from "./avatar";
import { SearchInput } from "./field";
import { Skeleton, Spinner } from "./feedback";
import { formatNumber } from "@/lib/format/numbers";

/** Options page size used by every async selector. */
export const OPTIONS_LIMIT = 100;

const DEBOUNCE_MS = 300;

export interface ComboboxOption<T = unknown> {
  value: string;
  label: string;
  description?: string;
  /** Optional name used to render an avatar next to the label. */
  avatar?: string;
  disabled?: boolean;
  /** Optional payload handed back to the caller on selection. */
  data?: T;
}

export interface ComboboxResult<T = unknown> {
  items: ComboboxOption<T>[];
  total: number;
}

export interface ComboboxProps<T = unknown> {
  id?: string;
  value: string;
  /** Label for the current value when it is not in the fetched page (edit screens). */
  selectedLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  invalid?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  fetchOptions: (query: string) => Promise<ComboboxResult<T>>;
  /** Resolves a label for an existing value that the parent cannot describe. */
  resolveOption?: (value: string) => Promise<ComboboxOption<T> | null | undefined>;
  onChange: (value: string, option?: ComboboxOption<T>) => void;
}

const control =
  "w-full rounded-lg border bg-field text-sm text-fg transition-colors placeholder:text-soft hover:border-line-strong focus:border-brand focus:bg-card focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Searchable selector backed by a paginated API call.
 *
 * The list is fetched lazily when the panel opens, debounced while typing and
 * capped at `OPTIONS_LIMIT` rows per request. Labels stay visible for values
 * that are not part of the current result page (edit screens) through
 * `selectedLabel`/`resolveOption`.
 */
export function Combobox<T = unknown>({
  id,
  value,
  selectedLabel,
  placeholder = "انتخاب کنید",
  searchPlaceholder = "جستجو…",
  emptyText = "موردی پیدا نشد.",
  invalid,
  disabled,
  clearable = true,
  className,
  fetchOptions,
  resolveOption,
  onChange,
}: ComboboxProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ComboboxOption<T>[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<ComboboxOption<T> | null>(null);
  const [resolved, setResolved] = useState<ComboboxOption<T> | null>(null);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);
  const fetchRef = useRef(fetchOptions);
  const resolveRef = useRef(resolveOption);
  const listId = useId();
  const searchId = useId();

  fetchRef.current = fetchOptions;
  resolveRef.current = resolveOption;

  const close = useCallback(() => {
    requestRef.current += 1;
    setOpen(false);
    setQuery("");
    setError(false);
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 268), window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const gap = 6;
    const spacer = 8;
    const maxPanel = 360;
    const roomBelow = window.innerHeight - rect.bottom - spacer;
    const roomAbove = rect.top - spacer;
    const openAbove = roomBelow < 280 && roomAbove > roomBelow;
    const maxHeight = Math.max(160, Math.min(maxPanel, openAbove ? roomAbove : roomBelow));
    const top = openAbove
      ? Math.max(spacer, rect.top - maxHeight - gap)
      : Math.min(rect.bottom + gap, window.innerHeight - maxHeight - spacer);
    setPosition({ top, left, width, maxHeight });
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    const onScroll = () => place();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const request = ++requestRef.current;
    const term = query.trim();
    const timer = window.setTimeout(
      () => {
        setLoading(true);
        setError(false);
        fetchRef
          .current(term)
          .then((result) => {
            if (request !== requestRef.current) return;
            setItems(result.items);
            setTotal(result.total);
          })
          .catch(() => {
            if (request !== requestRef.current) return;
            setItems([]);
            setTotal(0);
            setError(true);
          })
          .finally(() => {
            if (request === requestRef.current) setLoading(false);
          });
      },
      term ? DEBOUNCE_MS : 0,
    );
    return () => window.clearTimeout(timer);
  }, [open, query]);

  useEffect(() => {
    setActive(0);
  }, [items]);

  useEffect(() => {
    if (picked && picked.value !== value) setPicked(null);
  }, [value, picked]);

  useEffect(() => {
    if (disabled && open) close();
  }, [disabled, open, close]);

  useEffect(() => {
    if (!value || selectedLabel || picked?.value === value || !resolveRef.current) {
      setResolved(null);
      return;
    }
    let cancelled = false;
    resolveRef
      .current(value)
      .then((option) => {
        if (!cancelled) setResolved(option ?? null);
      })
      .catch(() => {
        if (!cancelled) setResolved(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value, selectedLabel, picked]);

  const label = value
    ? (picked?.value === value ? picked.label : undefined) ||
      selectedLabel ||
      (resolved?.value === value ? resolved.label : undefined) ||
      value
    : "";

  const choose = (option: ComboboxOption<T>) => {
    if (option.disabled) return;
    setPicked(option);
    onChange(option.value, option);
    close();
  };

  const clear = () => {
    setPicked(null);
    setResolved(null);
    onChange("", undefined);
  };

  const move = (direction: 1 | -1) => {
    if (items.length === 0) return;
    let index = active;
    for (let step = 0; step < items.length; step += 1) {
      index = (index + direction + items.length) % items.length;
      if (!items[index]?.disabled) {
        setActive(index);
        document.getElementById(`${listId}-option-${index}`)?.scrollIntoView({ block: "nearest" });
        return;
      }
    }
  };

  const panelMaxHeight = position && Number.isFinite(position.maxHeight) ? position.maxHeight : 320;
  const listMaxHeight = Math.max(120, panelMaxHeight - 64 - (total > items.length ? 32 : 0));

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        ref={triggerRef}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid}
        onClick={() => {
          if (open) close();
          else {
            setOpen(true);
            setQuery("");
            setItems([]);
            setTotal(0);
            setLoading(true);
            setError(false);
          }
        }}
        className={cn(
          control,
          "flex h-10 items-center justify-between gap-2 px-3 text-start",
          invalid ? "border-bad" : "border-fieldline",
          !label && "text-soft",
          value && clearable ? "pe-16" : "pe-9",
        )}
      >
        <span className="truncate">{label || placeholder}</span>
      </button>

      <Icon
        name="down"
        size={15}
        className={cn(
          "pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-soft transition-transform",
          open && "rotate-180",
        )}
      />

      {value && clearable && !disabled && (
        <button
          type="button"
          aria-label="پاک کردن انتخاب"
          onClick={(event) => {
            event.stopPropagation();
            clear();
          }}
          className="absolute end-8 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-md text-soft transition hover:bg-field hover:text-fg"
        >
          <Icon name="x" size={12} />
        </button>
      )}

      {open &&
        position &&
        createPortal(
          <div
            ref={panelRef}
            dir="rtl"
            data-combobox-panel=""
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: panelMaxHeight,
            }}
            className="animate-pop fixed z-[95] flex flex-col overflow-hidden rounded-xl border border-line bg-card shadow-lg"
          >
            <div className="border-b border-line p-2">
              <SearchInput
                id={searchId}
                value={query}
                onChange={setQuery}
                placeholder={searchPlaceholder}
                autoFocus
                autoComplete="off"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={items[active] ? `${listId}-option-${active}` : undefined}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    move(1);
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    move(-1);
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    if (items[active] && !loading) choose(items[active]);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    close();
                  }
                }}
              />
            </div>

            <div
              id={listId}
              role="listbox"
              aria-label="گزینه‌ها"
              style={{
                maxHeight: listMaxHeight,
              }}
              className="scrollbar-slim min-h-0 flex-1 overflow-y-auto p-1.5"
            >
              {loading &&
                items.length === 0 &&
                Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="mb-1.5 h-10 w-full rounded-lg" />
                ))}

              {loading && items.length > 0 && (
                <p className="flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-mute">
                  <Spinner size={12} />
                  در حال جستجو…
                </p>
              )}

              {!loading && error && (
                <p className="px-2 py-6 text-center text-[12.5px] text-bad">
                  دریافت گزینه‌ها ناموفق بود. دوباره تلاش کنید.
                </p>
              )}

              {!loading && !error && items.length === 0 && (
                <p className="px-2 py-6 text-center text-[12.5px] text-mute">{emptyText}</p>
              )}

              {items.map((option, index) => (
                <button
                  key={`${option.value}-${index}`}
                  id={`${listId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled}
                  disabled={option.disabled}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(option)}
                  className={cn(
                    "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-start transition",
                    option.disabled
                      ? "cursor-not-allowed opacity-45"
                      : index === active
                        ? "bg-brand-soft"
                        : "hover:bg-field",
                  )}
                >
                  {option.avatar && <Avatar name={option.avatar} size="xs" />}
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-medium text-fg">{option.label}</span>
                    {option.description && (
                      <span className="truncate text-[11px] text-mute">{option.description}</span>
                    )}
                  </span>
                  {option.value === value && (
                    <Icon name="check" size={14} className="mt-0.5 shrink-0 text-brand" />
                  )}
                </button>
              ))}
            </div>

            {!loading && total > items.length && (
              <p className="border-t border-line px-3 py-2 text-[11px] text-mute">
                نمایش {formatNumber(items.length)} از {formatNumber(total)} نتیجه؛ برای یافتن موارد
                بیشتر جستجو کنید.
              </p>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
