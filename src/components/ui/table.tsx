"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icons";
import { EmptyState, ErrorState } from "./feedback";
import { Skeleton } from "./feedback";

export interface Column<T> {
  id: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  align?: "start" | "center" | "end";
  width?: string;
  className?: string;
  sortable?: boolean;
}

export interface SortState {
  id: string;
  direction: "asc" | "desc";
  onSort: (id: string) => void;
}

const ALIGN = { start: "text-start", center: "text-center", end: "text-end" } as const;

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  isLoading = false,
  loadingRows = 5,
  error,
  onRetry,
  empty,
  zebra = false,
  maxHeight,
  stickyHeader = true,
  minWidth = "min-w-[720px]",
  sort,
  onRowClick,
  footer,
  className,
}: {
  columns: Column<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string | number;
  isLoading?: boolean;
  loadingRows?: number;
  error?: Error | null;
  onRetry?: () => void;
  empty?: ReactNode;
  zebra?: boolean;
  maxHeight?: string;
  stickyHeader?: boolean;
  minWidth?: string;
  sort?: SortState;
  onRowClick?: (row: T) => void;
  footer?: ReactNode;
  className?: string;
}) {
  if (error)
    return (
      <ErrorState message="دریافت لیست ناموفق بود." description={error.message} onRetry={onRetry} />
    );

  return (
    <div className={cn("scrollbar-slim w-full overflow-auto", maxHeight, className)}>
      <table dir="rtl" className={cn("w-full border-collapse text-start", minWidth)}>
        <thead
          className={cn(
            "bg-th text-[12px] font-medium text-mute",
            stickyHeader && "sticky top-0 z-[2]",
          )}
        >
          <tr>
            {columns.map((column) => {
              const active = sort?.id === column.id;
              return (
                <th
                  key={column.id}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5 text-right font-medium first:ps-5 last:pe-5",
                    column.width,
                  )}
                >
                  {column.sortable && sort ? (
                    <button
                      type="button"
                      onClick={() => sort.onSort(column.id)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded transition hover:text-fg",
                        active && "text-fg",
                      )}
                    >
                      {column.header}
                      <Icon
                        name={active && sort.direction === "asc" ? "up" : "down"}
                        size={13}
                        className={cn("transition", active ? "opacity-100" : "opacity-30")}
                      />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: loadingRows }).map((_, index) => (
              <tr key={`skeleton-${index}`} className="border-t border-line">
                {columns.map((column) => (
                  <td key={column.id} className="px-4 py-3.5 first:ps-5 last:pe-5">
                    <Skeleton className="h-3.5 w-full max-w-[140px]" />
                  </td>
                ))}
              </tr>
            ))}

          {!isLoading &&
            rows.map((row, rowIndex) => (
              <tr
                key={getRowKey(row, rowIndex)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "border-t border-line text-[13px] text-fg transition-colors",
                  zebra && rowIndex % 2 === 1 ? "bg-page" : "bg-card",
                  onRowClick && "cursor-pointer hover:bg-brand-soft/60",
                  !onRowClick && "hover:bg-field/60",
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      "px-4 py-3 first:ps-5 last:pe-5",
                      ALIGN[column.align ?? "start"],
                      column.className,
                    )}
                  >
                    {column.cell(row, rowIndex)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
        {footer && (
          <tfoot className="border-t border-line bg-th text-[13px] font-medium text-fg2">
            {footer}
          </tfoot>
        )}
      </table>

      {!isLoading &&
        rows.length === 0 &&
        (empty ?? <EmptyState title="موردی برای نمایش وجود ندارد" compact />)}
    </div>
  );
}
