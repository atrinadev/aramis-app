"use client";

import { Button, Select } from "@/components/ui";
import { formatNumber, toLatinDigits } from "@/lib/format/numbers";

/** Shared pager for financial document tables. */
export function TablePagination({
  page,
  pageCount,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[12px] text-mute">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          نمایش {formatNumber(start)} تا {formatNumber(end)} از {formatNumber(total)} مورد
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px]">تعداد در صفحه</span>
          <div className="w-[76px]">
            <Select
              aria-label="تعداد ردیف در صفحه"
              value={String(pageSize)}
              options={[10, 20, 50].map((size) => ({
                value: String(size),
                label: formatNumber(size),
              }))}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              className="h-8 text-[12px]"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[11px]">
          صفحه {formatNumber(page)} از {formatNumber(pageCount)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon="right"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          قبلی
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          iconEnd="left"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          بعدی
        </Button>
      </div>
    </div>
  );
}

/** Converts Persian digits in an arbitrary text query for numeric comparisons. */
export const normalizeQuery = (value: string) => toLatinDigits(value.trim());
