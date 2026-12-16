"use client";

import { useState } from "react";
import type { Appointment, TreatmentPlan } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Badge,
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
import {
  AppointmentStatusBadge,
  PaymentStatusBadge,
  PlanStatusBadge,
} from "@/features/shared/status";
import { FinancialSummaryPanel } from "@/features/finance/components/financial-summary";
import { formatDate } from "@/lib/format/dates";
import { formatNumber } from "@/lib/format/numbers";
import { patientsApi } from "./api";
import { appointmentsApi } from "@/features/appointments/api";
import { plansApi } from "@/features/treatment-plans/api";

export type PatientTab = "info" | "medical" | "financial";

export function PatientPanel({ id, tab = "info" }: { id: string; tab?: PatientTab }) {
  const patient = useQuery(`patients:detail:${id}`, () => patientsApi.get(id));
  const base = `/patients/${id}`;

  if (patient.error && !patient.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات مراجع ناموفق بود."
        description={patient.error.message}
        onRetry={patient.refetch}
      />
    );
  }

  if (patient.isLoading && !patient.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!patient.data) return null;
  const data = patient.data;

  return (
    <>
      <PageHeader
        title={`پنل ${data.name}`}
        description="اطلاعات شخصی، پرونده درمانی و امور مالی مراجع"
        breadcrumb={[{ label: "مراجعان", href: "/patients" }, { label: data.name }]}
        meta={<Badge tone="brand">{data.gender === "female" ? "زن" : "مرد"}</Badge>}
        actions={
          <>
            <Button href={`${base}/edit`} variant="outline" icon="pencil">
              ویرایش
            </Button>
            <Button href={`${base}/financial/new`} icon="plus">
              ایجاد تراکنش / تسویه
            </Button>
          </>
        }
      />

      <LinkTabs
        ariaLabel="بخش‌های پنل مراجع"
        activeHref={tab === "info" ? base : `${base}/${tab}`}
        items={[
          { href: base, label: "اطلاعات شخصی" },
          { href: `${base}/medical`, label: "اطلاعات درمانی و جلسات" },
          { href: `${base}/financial`, label: "امور مالی" },
        ]}
      />

      {tab === "info" && (
        <>
          <Card className="p-5">
            <DetailGrid
              columns={3}
              items={[
                { label: "نام و نام خانوادگی", value: data.name },
                { label: "شماره تماس", value: <span dir="auto">{data.phone}</span> },
                { label: "تاریخ تولد", value: data.birthDate ? formatDate(data.birthDate) : "—" },
                { label: "شغل", value: data.job || "—" },
                { label: "آدرس", value: data.address || "—" },
                { label: "تاریخ ثبت پرونده", value: formatDate(data.createdAt) },
              ]}
            />
          </Card>
          <Card>
            <CardHeader title="یادداشت" description="یادداشت‌های پذیرش درباره این مراجع" />
            <p className="px-5 pb-5 text-[13px] leading-6 text-mute">یادداشتی ثبت نشده است.</p>
          </Card>
        </>
      )}

      {tab === "medical" && <PatientMedicalTab id={id} />}
      {tab === "financial" && (
        <FinancialSummaryPanel
          scope="patient"
          id={id}
          basePath={base}
          createHref={`${base}/financial/new`}
          invoiceCreateHref={`${base}/financial/invoice/new`}
        />
      )}
    </>
  );
}

function PatientMedicalTab({ id }: { id: string }) {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const appointments = useQuery(`appointments:patient:${id}`, () =>
    appointmentsApi.list({ patientId: id }),
  );
  const plans = useQuery(`plans:patient:${id}`, () => plansApi.list({ patientId: id }));

  const appointmentColumns: Column<Appointment>[] = [
    { id: "date", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
    {
      id: "specialist",
      header: "متخصص",
      cell: (row) => <PersonCell name={row.specialistName} avatar={false} />,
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

  const planColumns: Column<TreatmentPlan>[] = [
    {
      id: "select",
      header: "انتخاب",
      width: "w-[64px]",
      cell: (row) => (
        <input
          type="radio"
          name="plan"
          aria-label={`انتخاب ${row.title}`}
          checked={selectedPlan === row.id}
          onChange={() => setSelectedPlan(row.id)}
          className="size-4 accent-[var(--brand)]"
        />
      ),
    },
    {
      id: "title",
      header: "عنوان",
      cell: (row) => <span className="font-medium text-fg">{row.title}</span>,
    },
    {
      id: "specialist",
      header: "درمانگر",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    { id: "status", header: "وضعیت", cell: (row) => <PlanStatusBadge status={row.status} /> },
    {
      id: "sessions",
      header: "جلسات",
      cell: (row) => (
        <span className="tabular">{`${formatNumber(row.completedSessions)} از ${formatNumber(row.sessionsCount)}`}</span>
      ),
    },
    { id: "start", header: "تاریخ شروع", cell: (row) => <DateCell value={row.startsAt} /> },
  ];

  const activePlan = plans.data?.items.find((plan) => plan.id === selectedPlan);

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader title="لیست نوبت‌ها" description="جلسات ثبت‌شده برای این مراجع" />
        <DataTable
          columns={appointmentColumns}
          rows={appointments.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={appointments.isLoading}
          error={appointments.error}
          onRetry={appointments.refetch}
          minWidth="min-w-[860px]"
          maxHeight="max-h-[420px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">
              نوبتی برای این مراجع ثبت نشده است.
            </p>
          }
        />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="برنامه‌های درمان"
          description="برای مشاهده پرونده، یک برنامه را انتخاب کنید"
        />
        <DataTable
          columns={planColumns}
          rows={plans.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={plans.isLoading}
          error={plans.error}
          onRetry={plans.refetch}
          minWidth="min-w-[780px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">برنامه درمانی ثبت نشده است.</p>
          }
        />
      </Card>

      <Card>
        <CardHeader
          title="پرونده پزشکی"
          description={activePlan ? activePlan.title : "یک برنامه درمان را انتخاب کنید"}
        />
        {activePlan ? (
          <div className="flex flex-col gap-3 px-5 pb-5 text-[13px] leading-6 text-fg2">
            <p>
              <span className="text-mute">درمانگر: </span>
              {activePlan.specialistName}
            </p>
            <p>
              <span className="text-mute">یادداشت جلسات: </span>
              {activePlan.notes || "یادداشتی ثبت نشده است."}
            </p>
            <p>
              <span className="text-mute">پیشرفت: </span>
              {formatNumber(activePlan.completedSessions)} جلسه از{" "}
              {formatNumber(activePlan.sessionsCount)} جلسه
            </p>
          </div>
        ) : (
          <p className="px-5 pb-8 text-[13px] text-mute">
            ابتدا یک برنامه درمان انتخاب یا ایجاد کنید.
          </p>
        )}
      </Card>
    </>
  );
}
