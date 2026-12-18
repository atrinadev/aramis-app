"use client";

import type { Appointment, Service } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  LinkTabs,
  PageHeader,
  Skeleton,
  type Column,
} from "@/components/ui";
import { DateCell, MoneyCell, PersonCell } from "@/features/shared/cells";
import { DetailGrid } from "@/features/shared/form-page";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import {
  ActiveStatusBadge,
  AppointmentStatusBadge,
  PaymentStatusBadge,
} from "@/features/shared/status";
import { FinancialSummaryPanel } from "@/features/finance/components/financial-summary";
import { formatNumber, formatPercent } from "@/lib/format/numbers";
import { specialistsApi } from "./api";
import { appointmentsApi } from "@/features/appointments/api";

export type SpecialistTab = "info" | "sessions" | "financial" | "services";

export function SpecialistPanel({ id, tab = "info" }: { id: string; tab?: SpecialistTab }) {
  const specialist = useQuery(`specialists:detail:${id}`, () => specialistsApi.get(id));
  const base = `/specialists/${id}`;

  if (specialist.error && !specialist.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات متخصص ناموفق بود."
        description={specialist.error.message}
        onRetry={specialist.refetch}
      />
    );
  }

  if (specialist.isLoading && !specialist.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!specialist.data) return null;
  const data = specialist.data;

  const action =
    tab === "services" ? (
      <Button href={`${base}/services/new`} icon="plus">
        افزودن خدمت
      </Button>
    ) : (
      <Button href={`${base}/financial/new`} icon="plus">
        ایجاد تراکنش / تسویه
      </Button>
    );

  return (
    <>
      <PageHeader
        title={`پنل ${data.name}`}
        description="اطلاعات، جلسات، امور مالی و خدمات این متخصص"
        breadcrumb={[{ label: "متخصصین", href: "/specialists" }, { label: data.name }]}
        meta={<ActiveStatusBadge status={data.status} />}
        actions={
          <>
            <Button href={`${base}/edit`} variant="outline" icon="pencil">
              ویرایش
            </Button>
            {action}
          </>
        }
      />

      <LinkTabs
        ariaLabel="بخش‌های پنل متخصص"
        activeHref={tab === "info" ? base : `${base}/${tab}`}
        items={[
          { href: base, label: "اطلاعات شخصی" },
          { href: `${base}/sessions`, label: "جلسات" },
          { href: `${base}/financial`, label: "امور مالی" },
          { href: `${base}/services`, label: "خدمات" },
        ]}
      />

      {tab === "info" && (
        <Card className="p-5">
          <DetailGrid
            columns={3}
            items={[
              { label: "نام و نام خانوادگی", value: data.name },
              { label: "تخصص", value: data.specialty },
              { label: "شماره تماس", value: <span dir="auto">{data.phone}</span> },
              {
                label: "شماره نظام روانشناسی",
                value: <span className="tabular">{data.licenseNo || "—"}</span>,
              },
              { label: "سهم کلینیک", value: formatPercent(data.clinicSharePct) },
              { label: "جلسات برگزارشده", value: `${formatNumber(data.sessionsCount)} جلسه` },
            ]}
          />
        </Card>
      )}

      {tab === "sessions" && <SpecialistSessions id={id} />}
      {tab === "financial" && (
        <FinancialSummaryPanel
          scope="specialist"
          id={id}
          basePath={base}
          createHref={`${base}/financial/new`}
          settlementCreateHref={`${base}/financial/settlement/new`}
        />
      )}
      {tab === "services" && <SpecialistServices id={id} />}
    </>
  );
}

function SpecialistSessions({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useQuery(`appointments:specialist:${id}`, () =>
    appointmentsApi.list({ specialistId: id }),
  );

  const columns: Column<Appointment>[] = [
    { id: "patient", header: "مراجع", cell: (row) => <PersonCell name={row.patientName} /> },
    { id: "date", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
    {
      id: "service",
      header: "خدمت",
      cell: (row) => <span className="text-fg2">{row.serviceTitle}</span>,
    },
    {
      id: "room",
      header: "محل برگزاری",
      cell: (row) => <span className="text-fg2">{row.roomName ?? "—"}</span>,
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
      id: "amount",
      header: "مبلغ",
      align: "end",
      cell: (row) => <MoneyCell value={row.amount} unit />,
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardHeader title="لیست جلسات" description="جلساتی که برای این متخصص ثبت شده‌اند" />
      <DataTable
        columns={columns}
        rows={data?.items ?? []}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        minWidth="min-w-[900px]"
        maxHeight="max-h-[600px]"
        empty={
          <p className="py-12 text-center text-[13px] text-mute">
            جلسه‌ای برای این متخصص ثبت نشده است.
          </p>
        }
      />
    </Card>
  );
}

function SpecialistServices({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useQuery(`services:${id}`, () =>
    specialistsApi.services(id),
  );
  const del = useDeleteAction({
    remove: specialistsApi.removeService,
    invalidate: `services:${id}`,
    entityLabel: "خدمت",
  });

  const columns: Column<Service>[] = [
    {
      id: "title",
      header: "عنوان خدمت",
      cell: (row) => <span className="font-medium text-fg">{row.title}</span>,
    },
    {
      id: "duration",
      header: "مدت",
      cell: (row) => <span className="tabular">{formatNumber(row.durationMin)} دقیقه</span>,
    },
    {
      id: "price",
      header: "مبلغ",
      align: "end",
      cell: (row) => <MoneyCell value={row.price} unit />,
    },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => (
        <span className={row.status === "active" ? "text-ok" : "text-mute"}>
          {row.status === "active" ? "فعال" : "غیرفعال"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          editHref={`/specialists/${id}/services/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.title)}
        />
      ),
    },
  ];

  return (
    <ListCard
      title="خدمات متخصص"
      description="خدمات قابل ارائه، مدت و مبلغ هر خدمت"
      toolbar={
        <Button href={`/specialists/${id}/services/new`} size="sm" icon="plus">
          افزودن خدمت
        </Button>
      }
    >
      <DataTable
        columns={columns}
        rows={data?.items ?? []}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        minWidth="min-w-[640px]"
        empty={
          <p className="py-12 text-center text-[13px] text-mute">
            خدمتی برای این متخصص ثبت نشده است.
          </p>
        }
      />
    </ListCard>
  );
}
