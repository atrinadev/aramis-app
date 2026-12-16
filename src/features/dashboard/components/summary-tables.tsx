"use client";

import Link from "next/link";
import type { Appointment, Patient } from "@/lib/api/types";
import { Button, DataTable, Skeleton, type Column } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatRelativeDay, formatTime } from "@/lib/format/dates";
import { PersonCell } from "@/features/shared/cells";
import { AppointmentStatusBadge, PaymentStatusBadge } from "@/features/shared/status";

export function TodayAppointmentsCard({
  data,
  isLoading = false,
}: {
  data: Appointment[];
  isLoading?: boolean;
}) {
  const columns: Column<Appointment>[] = [
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => <PersonCell name={row.patientName} avatar={false} />,
    },
    {
      id: "time",
      header: "ساعت",
      cell: (row) => <span className="whitespace-nowrap tabular">{formatTime(row.startsAt)}</span>,
    },
    {
      id: "specialist",
      header: "متخصص",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => <AppointmentStatusBadge status={row.status} />,
    },
    {
      id: "payment",
      header: "پرداخت",
      cell: (row) => <PaymentStatusBadge status={row.paymentStatus} />,
    },
    {
      id: "action",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <Link
          href={`/appointments/${row.id}/edit`}
          className="font-medium text-brand hover:underline"
        >
          ویرایش
        </Link>
      ),
    },
  ];

  if (isLoading) {
    return (
      <CardShell title="نوبت‌های امروز" href="/appointments">
        <div className="flex flex-col gap-2 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      </CardShell>
    );
  }

  return (
    <CardShell title="نوبت‌های امروز" href="/appointments">
      <DataTable
        columns={columns}
        rows={data}
        getRowKey={(row) => row.id}
        minWidth="min-w-[640px]"
        maxHeight="max-h-[360px]"
        empty={<EmptyRow text="برای امروز نوبتی ثبت نشده است." />}
      />
    </CardShell>
  );
}

export function RecentPatientsCard({
  data,
  isLoading = false,
}: {
  data: Patient[];
  isLoading?: boolean;
}) {
  const columns: Column<Patient>[] = [
    {
      id: "name",
      header: "مراجع",
      cell: (row) => <PersonCell name={row.name} avatar={false} />,
    },
    {
      id: "phone",
      header: "شماره تماس",
      cell: (row) => (
        <span className="tabular" dir="auto">
          {row.phone}
        </span>
      ),
    },
    { id: "job", header: "شغل", cell: (row) => <span className="text-fg2">{row.job || "—"}</span> },
    {
      id: "joined",
      header: "تاریخ ثبت",
      cell: (row) => <span className="whitespace-nowrap">{formatRelativeDay(row.createdAt)}</span>,
    },
    {
      id: "action",
      header: "پنل مراجع",
      align: "end",
      cell: (row) => (
        <Link href={`/patients/${row.id}`} className="font-medium text-brand hover:underline">
          مشاهده
        </Link>
      ),
    },
  ];

  if (isLoading) {
    return (
      <CardShell title="مراجعان جدید" href="/patients">
        <div className="flex flex-col gap-2 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      </CardShell>
    );
  }

  return (
    <CardShell title="مراجعان جدید" href="/patients">
      <DataTable
        columns={columns}
        rows={data}
        getRowKey={(row) => row.id}
        minWidth="min-w-[620px]"
        maxHeight="max-h-[360px]"
        empty={<EmptyRow text="هنوز مراجعی ثبت نشده است." />}
      />
    </CardShell>
  );
}

function CardShell({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-card shadow-xs">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <h2 className="text-[15px] font-bold text-fg">{title}</h2>
        <Button href={href} variant="link" size="sm" iconEnd="left">
          مشاهده همه
        </Button>
      </div>
      <div className="min-h-0 flex-1 border-t border-line">{children}</div>
    </section>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <Icon name="inbox" size={20} className="text-soft" />
      <p className="text-[13px] text-mute">{text}</p>
    </div>
  );
}
