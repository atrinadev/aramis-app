"use client";

import type { ReactNode } from "react";
import { Card, IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Card wrapper for list screens: header, optional toolbar and table body. */
export function ListCard({
  title,
  description,
  toolbar,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-[12px] text-mute">{description}</p>}
        </div>
        {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
      </div>
      {children}
    </Card>
  );
}

/** Consistent inline actions at the end of a table row. */
export function RowActions({
  viewHref,
  viewLabel = "مشاهده",
  editHref,
  editLabel = "ویرایش",
  onDelete,
  deleteLabel = "حذف",
  children,
}: {
  viewHref?: string;
  viewLabel?: string;
  editHref?: string;
  editLabel?: string;
  onDelete?: () => void;
  deleteLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      {children}
      {viewHref && <IconButton icon="eye" label={viewLabel} size="sm" href={viewHref} />}
      {editHref && <IconButton icon="pencil" label={editLabel} size="sm" href={editHref} />}
      {onDelete && (
        <IconButton
          icon="trash"
          label={deleteLabel}
          size="sm"
          className="text-bad hover:bg-bad-soft hover:text-bad"
          onClick={onDelete}
        />
      )}
    </div>
  );
}
