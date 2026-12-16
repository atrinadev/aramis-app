"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Crumb } from "@/components/ui";
import { Button, CardFooter, PageHeader, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Standard page shell used by every create/edit screen. */
export function FormPage({
  title,
  description,
  breadcrumb,
  onSubmit,
  submitLabel = "ذخیره",
  cancelHref,
  children,
  pending = false,
  footerExtra,
  className,
}: {
  title: string;
  description?: string;
  breadcrumb?: Crumb[];
  onSubmit: () => void;
  submitLabel?: string;
  cancelHref: string;
  children: ReactNode;
  pending?: boolean;
  footerExtra?: ReactNode;
  className?: string;
}) {
  const router = useRouter();

  return (
    <>
      <PageHeader title={title} description={description} breadcrumb={breadcrumb} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className={cn("w-full rounded-xl border border-line bg-card shadow-xs", className)}
      >
        <div className="flex flex-col gap-6 p-5 sm:p-6">{children}</div>
        <CardFooter className="justify-between bg-page/40">
          <div className="flex items-center gap-2">
            <Button type="submit" loading={pending}>
              {submitLabel}
            </Button>
            <Button variant="outline" onClick={() => router.push(cancelHref)}>
              انصراف
            </Button>
          </div>
          {footerExtra}
        </CardFooter>
      </form>
    </>
  );
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-1 border-b border-line pb-3">
        <h2 className="text-[15px] font-bold text-fg">{title}</h2>
        {description && <p className="text-[12.5px] leading-5 text-mute">{description}</p>}
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

export function DetailGrid({
  items,
  columns = 4,
}: {
  items: { label: string; value: ReactNode }[];
  columns?: 2 | 3 | 4;
}) {
  const cols = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 xl:grid-cols-3",
    4: "sm:grid-cols-2 xl:grid-cols-4",
  }[columns];
  return (
    <div className={cn("grid gap-3", cols)}>
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border border-line bg-field/50 px-4 py-3">
          <p className="text-[11.5px] text-mute">{item.label}</p>
          <p className="mt-1 text-sm font-medium text-fg">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

export function KeyValueList({
  items,
  className,
}: {
  items: { label: string; value: ReactNode }[];
  className?: string;
}) {
  return (
    <dl className={cn("flex flex-col divide-y divide-line", className)}>
      {items.map((item) => (
        <div key={item.label} className="flex items-start justify-between gap-4 py-2.5 text-[13px]">
          <dt className="text-mute">{item.label}</dt>
          <dd className="text-end font-medium text-fg">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Placeholder shown while a create/edit screen waits for reference data. */
export function FormSkeleton({ label, error = false }: { label: string; error?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-8 w-56" />
      <div className="rounded-xl border border-line bg-card p-6">
        <p className={error ? "text-sm text-bad" : "text-sm text-mute"}>{label}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
