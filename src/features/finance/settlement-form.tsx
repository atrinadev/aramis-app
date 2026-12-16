"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Specialist, Transaction } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  Button,
  Card,
  Combobox,
  Field,
  FormGrid,
  OPTIONS_LIMIT,
  TextInput,
  Textarea,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { FormPage, FormSection } from "@/features/shared/form-page";
import { specialistOption } from "@/features/shared/combobox-options";
import { TransactionMethodBadge } from "@/features/shared/status";
import { toast } from "@/lib/toast-store";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { specialistShare, transactionUnallocated } from "@/lib/finance/calculations";
import { appointmentsApi } from "@/features/appointments/api";
import { specialistsApi } from "@/features/specialists/api";
import { financeApi, type SettlementInput } from "./api";
import { SessionSelector, type SelectableSession } from "./components/session-selector";

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

/** Creates a specialist settlement from completed, unsettled sessions. */
export function SettlementForm({ backHref = "/settlements" }: { backHref?: string }) {
  const router = useRouter();
  const { session } = useSession();
  const [specialist, setSpecialist] = useState<Specialist | null>(null);
  const [values, setValues] = useState({
    specialistId: "",
    periodStart: daysAgo(30),
    periodEnd: new Date().toISOString(),
    notes: "",
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const sessions = useQuery(
    `settlement:eligible:${values.specialistId}`,
    () =>
      appointmentsApi.list({
        specialistId: values.specialistId,
        settleable: true,
        status: "done",
        sort: "date-asc",
      }),
    { enabled: Boolean(values.specialistId) },
  );

  const transactions = useQuery(
    `settlement:payments:${values.specialistId}`,
    () =>
      financeApi.transactions({
        specialistId: values.specialistId,
        direction: "out",
      }),
    { enabled: Boolean(values.specialistId) },
  );

  const commissionPct = specialist ? 100 - specialist.clinicSharePct : 0;

  const periodStartMs = new Date(values.periodStart).getTime();
  const periodEndMs = new Date(values.periodEnd).getTime();

  const selectableSessions = useMemo<SelectableSession[]>(
    () =>
      (sessions.data?.items ?? [])
        .filter((appointment) => {
          const time = new Date(appointment.startsAt).getTime();
          return time >= periodStartMs && time <= periodEndMs;
        })
        .map((appointment) => ({
          appointmentId: appointment.id,
          serviceTitle: appointment.serviceTitle,
          startsAt: appointment.startsAt,
          amount: appointment.amount,
          share: specialistShare(appointment.amount, commissionPct),
          patientName: appointment.patientName,
        })),
    [sessions.data, commissionPct, periodStartMs, periodEndMs],
  );

  useEffect(() => {
    setSelectedIds((current) => {
      const allowed = new Set(selectableSessions.map((session) => session.appointmentId));
      const next = current.filter((id) => allowed.has(id));
      return next.length === current.length ? current : next;
    });
  }, [selectableSessions]);

  const selectedSessions = selectableSessions.filter((session) =>
    selectedIds.includes(session.appointmentId),
  );
  const totalRevenue = selectedSessions.reduce((sum, session) => sum + session.amount, 0);
  const totalEntitlement = selectedSessions.reduce((sum, session) => sum + (session.share ?? 0), 0);
  const draftPaid = Object.values(allocations).reduce(
    (sum, value) => sum + (Number(toLatinDigits(value)) || 0),
    0,
  );
  const balance = Math.max(0, totalEntitlement - draftPaid);

  const setValue = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const selectSpecialist = (id: string, option?: { label: string; data?: Specialist }) => {
    setValues((current) => ({ ...current, specialistId: id }));
    setSpecialist(option?.data ?? null);
    setSelectedIds([]);
    setAllocations({});
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!values.specialistId) nextErrors.specialistId = "متخصص را انتخاب کنید.";
    if (selectedIds.length === 0) nextErrors.sessions = "حداقل یک جلسه انتخاب کنید.";
    if (new Date(values.periodStart) > new Date(values.periodEnd))
      nextErrors.period = "شروع دوره نمی‌تواند بعد از پایان آن باشد.";
    if (draftPaid > totalEntitlement)
      nextErrors.allocations = "پرداخت‌ها نمی‌توانند از سهم متخصص بیشتر باشند.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("لطفاً خطاهای فرم را برطرف کنید.");
      return;
    }

    const input: SettlementInput = {
      specialistId: values.specialistId,
      periodStart: values.periodStart,
      periodEnd: values.periodEnd,
      appointmentIds: selectedIds,
      notes: values.notes,
      createdBy: session?.user.name ?? "کاربر سیستم",
      allocations: Object.entries(allocations)
        .map(([transactionId, raw]) => ({
          transactionId,
          amount: Number(toLatinDigits(raw)) || 0,
        }))
        .filter((entry) => entry.amount > 0),
    };
    void mutation.run(input);
  };

  const mutation = useMutation(financeApi.createSettlement, {
    invalidate: ["settlements", "transactions", "appointments", "finance", "dashboard"],
    onSuccess: (result) => {
      toast.success("تسویه متخصص ایجاد شد و در انتظار تأیید است.");
      if (result) router.push(`/settlements/${result.id}`);
    },
    onError: (error) => toast.error("ایجاد تسویه ناموفق بود.", error.message),
  });

  return (
    <FormPage
      title="ایجاد تسویه متخصص"
      description="سهم متخصص از جلسات انجام‌شده محاسبه می‌شود. تسویه با پرداخت‌های واقعی جداگانه تسویه می‌شود."
      breadcrumb={[{ label: "تسویه متخصصان", href: backHref }, { label: "تسویه جدید" }]}
      onSubmit={submit}
      cancelHref={backHref}
      pending={mutation.isPending}
      submitLabel="ایجاد تسویه"
    >
      <FormSection title="اطلاعات تسویه" description="متخصص، دوره و شماره سند">
        <FormGrid columns={2}>
          <Field label="متخصص" required error={errors.specialistId} htmlFor="settlement-specialist">
            <Combobox<Specialist>
              id="settlement-specialist"
              value={values.specialistId}
              placeholder="انتخاب متخصص"
              searchPlaceholder="جستجوی نام یا تخصص…"
              selectedLabel={specialist?.name}
              fetchOptions={async (query) => {
                const result = await specialistsApi.list({ q: query, limit: OPTIONS_LIMIT });
                return { items: result.items.map(specialistOption), total: result.total };
              }}
              resolveOption={async (id) => specialistOption(await specialistsApi.get(id))}
              invalid={Boolean(errors.specialistId)}
              onChange={(value, option) => selectSpecialist(value, option)}
            />
          </Field>

          <Field label="شماره تسویه" htmlFor="settlement-number">
            <TextInput id="settlement-number" value="خودکار" disabled readOnly />
          </Field>

          <Field label="شروع دوره" htmlFor="settlement-period-start">
            <DateField
              id="settlement-period-start"
              value={values.periodStart}
              onChange={(iso) => setValue("periodStart", iso)}
            />
          </Field>
          <Field label="پایان دوره" error={errors.period} htmlFor="settlement-period-end">
            <DateField
              id="settlement-period-end"
              value={values.periodEnd}
              onChange={(iso) => setValue("periodEnd", iso)}
            />
          </Field>
        </FormGrid>

        {specialist && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-field/40 px-4 py-3 text-[12.5px]">
            <Badge tone="brand">سهم متخصص {formatNumber(commissionPct)}٪</Badge>
            <span className="text-mute">
              سهم کلینیک {formatNumber(specialist.clinicSharePct)}٪ · درصد سهم در هر جلسه ذخیره
              می‌شود.
            </span>
          </div>
        )}

        <Field label="یادداشت" htmlFor="settlement-notes">
          <Textarea
            id="settlement-notes"
            rows={2}
            placeholder="توضیحات تسویه…"
            value={values.notes}
            onChange={(event) => setValue("notes", event.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection
        title="جلسات قابل تسویه"
        description="فقط جلسات انجام‌شده‌ای که در تسویه دیگری ثبت نشده‌اند قابل انتخاب هستند."
      >
        <SessionSelector
          sessions={selectableSessions}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          mode="settlement"
          emptyText={
            values.specialistId
              ? "جلسه انجام‌شده و تسویه‌نشده‌ای برای این متخصص وجود ندارد."
              : "ابتدا متخصص را انتخاب کنید."
          }
        />
        {errors.sessions && <p className="text-[12px] text-bad">{errors.sessions}</p>}
      </FormSection>

      <FormSection
        title="پرداخت‌های خروجی"
        description="در صورت نیاز، بخشی از تراکنش‌های خروجی این متخصص را به تسویه تخصیص دهید."
      >
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full min-w-[700px] text-[12.5px]">
            <thead className="bg-sec text-[11px] text-mute">
              <tr>
                <th className="px-3 py-2 text-start font-medium">شماره</th>
                <th className="px-3 py-2 text-start font-medium">تاریخ</th>
                <th className="px-3 py-2 text-start font-medium">روش</th>
                <th className="px-3 py-2 text-end font-medium">مبلغ</th>
                <th className="px-3 py-2 text-end font-medium">مانده</th>
                <th className="px-3 py-2 text-start font-medium">تخصیص به این تسویه</th>
              </tr>
            </thead>
            <tbody>
              {(transactions.data?.items ?? []).map((transaction) => {
                const unallocated = transactionUnallocated(transaction);
                return (
                  <tr key={transaction.id} className="border-t border-line">
                    <td className="px-3 py-2 font-medium text-fg tabular">{transaction.number}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-fg2">
                      {formatDate(transaction.occurredAt)}
                    </td>
                    <td className="px-3 py-2">
                      <TransactionMethodBadge method={transaction.method} />
                    </td>
                    <td className="px-3 py-2 text-end tabular">
                      {formatMoney(transaction.amount, { unit: false })}
                    </td>
                    <td className="px-3 py-2 text-end text-fg2 tabular">
                      {formatMoney(unallocated, { unit: false })}
                    </td>
                    <td className="px-3 py-2">
                      {unallocated > 0 ? (
                        <TextInput
                          aria-label={`تخصیص از ${transaction.number}`}
                          inputMode="numeric"
                          placeholder="۰"
                          value={allocations[transaction.id] ?? ""}
                          onChange={(event) =>
                            setAllocations((current) => ({
                              ...current,
                              [transaction.id]: event.target.value,
                            }))
                          }
                          className="h-8 w-[120px]"
                        />
                      ) : (
                        <span className="text-mute">بدون مانده</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {(transactions.data?.items.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-[12.5px] text-mute">
                    تراکنش خروجی برای این متخصص ثبت نشده است.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {errors.allocations && <p className="text-[12px] text-bad">{errors.allocations}</p>}
      </FormSection>

      <FormSection title="خلاصه تسویه" description="محاسبه زنده از جلسات انتخاب‌شده">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Summary label="جمع درآمد خدمات" value={formatMoney(totalRevenue)} />
          <Summary label="سهم متخصص" value={formatMoney(totalEntitlement)} tone="brand" />
          <Summary label="پرداخت‌شده" value={formatMoney(draftPaid)} tone="success" />
          <Summary label="مانده قابل پرداخت" value={formatMoney(balance)} tone="warning" />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-mute">
          <Button href="/financial-docs/new" variant="link" size="sm" iconEnd="left">
            ثبت پرداخت جدید
          </Button>
          <span>درصد سهم هر جلسه در رکورد تسویه ذخیره می‌شود.</span>
        </div>
      </FormSection>
    </FormPage>
  );
}

function Summary({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "brand" | "success" | "warning";
}) {
  const toneClass = {
    neutral: "text-fg",
    brand: "text-brand",
    success: "text-ok",
    warning: "text-warn",
  }[tone];
  return (
    <Card className="p-4">
      <p className="text-[11.5px] text-mute">{label}</p>
      <p className={`mt-1 text-[17px] font-bold tabular ${toneClass}`}>{value}</p>
    </Card>
  );
}
