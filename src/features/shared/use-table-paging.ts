"use client";

import { useEffect, useMemo, useState } from "react";
import type { SortState } from "@/components/ui";

export interface PagingSort {
  id: string;
  direction: "asc" | "desc";
}

type Sorter<T> = (row: T) => string | number;

/**
 * Client-side sorting + pagination state for list panels. Filtering remains in
 * the panel so each tab keeps its own independent controls.
 */
export function useTablePaging<T>(
  rows: T[],
  {
    sorters,
    initialSort,
    initialPageSize = 10,
  }: {
    sorters: Record<string, Sorter<T>>;
    initialSort?: PagingSort;
    initialPageSize?: number;
  },
) {
  const [sort, setSort] = useState<PagingSort>(
    initialSort ?? { id: Object.keys(sorters)[0] ?? "", direction: "asc" },
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    const sorter = sorters[sort.id];
    if (!sorter) return rows;
    const copy = [...rows];
    copy.sort((left, right) => {
      const a = sorter(left);
      const b = sorter(right);
      const compare =
        typeof a === "number" && typeof b === "number"
          ? a - b
          : String(a).localeCompare(String(b), "fa");
      return sort.direction === "asc" ? compare : -compare;
    });
    return copy;
    // sorters is recreated by callers; sorting is recomputed when rows/sort change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pageCount);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort.id, sort.direction, pageSize]);

  const sortState: SortState = {
    id: sort.id,
    direction: sort.direction,
    onSort: (id) =>
      setSort((current) =>
        current.id === id
          ? { id, direction: current.direction === "asc" ? "desc" : "asc" }
          : { id, direction: "asc" },
      ),
  };

  return {
    rows: sorted.slice((safePage - 1) * pageSize, safePage * pageSize),
    total: sorted.length,
    page: safePage,
    pageCount,
    pageSize,
    setPage,
    setPageSize,
    sortState,
  };
}
