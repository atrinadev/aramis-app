"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Specialist } from "@/lib/api/types";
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
import { Icon } from "@/components/icons";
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
import { SelectedSessionsList } from "./components/selected-sessions-list";
import type { SelectableSession } from "./components/session-selector";
import { SessionPickerModal } from "./components/session-picker-modal";
import {
  TransactionPickerModal,
  type TransactionAllocationDraft,
} from "./components/transaction-picker-modal";

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

/** Creates a specialist settlement from explicitly selected sessions. */
export function SettlementForm({
  backHref = "/settlements",
  specialistId,
}: {
  backHref?: string;
  specialistId?: string;
}) {
  const router = useRouter();
  const search = useSearchParams();
  const { session } = useSession();
  const contextSpecialistId = specialistId ?? search.get("specialistId") ?? "";
  const lockedSpecialist = Boolean(contextSpecialistId);

  const [specialist, setSpecialist] = useState<Specialist | null>(null);
  const [values, setValues] = useState({
    specialistId: contextSpecialistId,
    periodStart: daysAgo(30),
    periodEnd: new Date().toISOString(),
    notes: "",
  });
  const [selectedSessions, setSelectedSessions] = useState<SelectableSession[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [transactionsOpen, setTransactionsOpen] = useState(false);
  const [draftAllocations, setDraftAllocations] = useState<TransactionAllocationDraft[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  /* Resolve the profile context specialist so the locked field shows their name. */
  useEffect(() => {
    if (!contextSpecialistId) return;
    let cancelled = false;
    specialistsApi
      .get(contextSpecialistId)
      .then((data) => {
        if (cancelled) return;
        setSpecialist(data);
        setValues((current) => ({ ...current, specialistId: data.id }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [contextSpecialistId]);

  /* Eligible sessions are only fetched when the Add Sessions interface opens. */
  const sessions = useQuery(
    `settlement:eligible:${values.specialistId}`,
    () =>
      appointmentsApi.list({
        specialistId: values.specialistId,
        settleable: true,
        status: "done",
        sort: "date-asc",
      }),
    { enabled: sessionsOpen && Boolean(values.specialistId) },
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

  const pickerSessions = useMemo<SelectableSession[]>(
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

  /* Changing the period removes sessions that no longer fit the range. */
  useEffect(() => {
    setSelectedSessions((current) => {
      const next = current.filter((item) => {
        const time = new Date(item.startsAt).getTime();
        return time >= periodStartMs && time <= periodEndMs;
      });
      return next.length === current.length ? current : next;
    });
  }, [periodStartMs, periodEndMs]);

  const draftTransactionIds = new Set(draftAllocations.map((entry) => entry.transactionId));
  const eligibleTransactions = useMemo(
    () =>
      (transactions.data?.items ?? []).filter(
        (transaction) =>
          transactionUnallocated(transaction) > 0 && !draftTransactionIds.has(transaction.id),
      ),
    // Exclude transactions already added to this draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions.data, draftAllocations],
  );

  const selectedRevenue = selectedSessions.reduce((sum, item) => sum + item.amount, 0);
  const totalEntitlement = selectedSessions.reduce((sum, item) => sum + (item.share ?? 0), 0);
  const draftPaid = draftAllocations.reduce((sum, entry) => sum + entry.amount, 0);
  const balance = Math.max(0, totalEntitlement - draftPaid);

  const setValue = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const selectSpecialist = (id: string, option?: { data?: Specialist }) => {
    setValues((current) => ({ ...current, specialistId: id }));
    setSpecialist(option?.data ?? null);
    setSelectedSessions([]);
    setDraftAllocations([]);
    setErrors({});
  };

  const removeSession = (appointmentId: string) => {
    setSelectedSessions((current) =>
      current.filter((item) => item.appointmentId !== appointmentId),
    );
    setErrors((current) => ({ ...current, sessions: "" }));
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!values.specialistId) nextErrors.specialistId = "متخصص را انتخاب کنید.";
    if (selectedSessions.length === 0) nextErrors.sessions = "حداقل یک جلسه به تسویه اضافه کنید.";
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
      contextSpecialistId: lockedSpecialist ? values.specialistId : undefined,
      periodStart: values.periodStart,
      periodEnd: values.periodEnd,
      appointmentIds: selectedSessions.map((item) => item.appointmentId),
      notes: values.notes,
      createdBy: session?.user.name ?? "کاربر سیستم",
      allocations: draftAllocations.map((entry) => ({
        transactionId: entry.transactionId,
        amount: entry.amount,
      })),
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

  const newTransactionHref = `/financial-docs/new?specialistId=${values.specialistId}`;

  return (
    <FormPage
      title="ایجاد تسویه متخصص"
      description="تسویه را خالی شروع کنید، جلسات واجد شرایط را اضافه کنید و در صورت نیاز تراکنش‌های خروجی موجود را تخصیص دهید."
      breadcrumb={[{ label: "اسناد مالی", href: "/financial-docs" }, { label: "تسویه جدید" }]}
      onSubmit={submit}
      cancelHref={backHref}
      pending={mutation.isPending}
      submitLabel="ایجاد تسویه"
    >
      <FormSection title="اطلاعات تسویه" description="متخصص، دوره و شماره سند">
        <FormGrid columns={2}>
          <Field
            label={
              <span className="inline-flex items-center gap-1.5">
                متخصص
                {lockedSpecialist && <Badge tone="neutral">قفل‌شده</Badge>}
              </span>
            }
            required
            error={errors.specialistId}
            htmlFor="settlement-specialist"
            description={
              lockedSpecialist ? "این متخصص از پروفایل انتخاب شده و قابل تغییر نیست." : undefined
            }
          >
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
              disabled={lockedSpecialist}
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
        title="جلسات سند"
        description="تسویه به‌صورت خالی شروع می‌شود. جلسات تسویه‌نشده متخصص را از پنجره انتخاب جستجو و اضافه کنید."
      >
        {selectedSessions.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line bg-field/30 px-4 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-sec text-soft">
              <Icon name="calendar" size={20} />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-[13px] font-medium text-fg2">
                هنوز جلسه‌ای به این تسویه اضافه نشده است.
              </p>
              <p className="text-[12px] text-mute">
                {values.specialistId
                  ? "جلسات انجام‌شده و تسویه‌نشده این متخصص را انتخاب کنید."
                  : "ابتدا متخصص را انتخاب کنید تا جلسات قابل افزودن مشخص شوند."}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              icon="plus"
              disabled={!values.specialistId}
              onClick={() => setSessionsOpen(true)}
            >
              افزودن جلسه
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-field/40 px-3.5 py-3">
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-fg2">
                <Badge tone="brand">{selectedSessions.length} جلسه در سند</Badge>
                <span className="text-mute">جمع سهم متخصص:</span>
                <span className="font-semibold text-fg tabular">
                  {formatMoney(totalEntitlement)}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="plus"
                onClick={() => setSessionsOpen(true)}
              >
                مدیریت جلسات
              </Button>
            </div>
            <SelectedSessionsList
              sessions={selectedSessions}
              mode="settlement"
              onRemove={removeSession}
            />
          </>
        )}
        {errors.sessions && <p className="text-[12px] text-bad">{errors.sessions}</p>}
      </FormSection>

      <FormSection
        title="تراکنش‌های تخصیص‌یافته"
        description="تراکنش‌های خروجی این متخصص را با مانده بدون تخصیص انتخاب و مبلغ تخصیص را مشخص کنید."
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-field/40 px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-fg2">
            <Badge tone={draftPaid > 0 ? "success" : "neutral"}>
              {draftPaid > 0 ? `پرداخت‌شده: ${formatMoney(draftPaid)}` : "بدون پرداخت تخصیص‌یافته"}
            </Badge>
            {eligibleTransactions.length === 0 && values.specialistId && (
              <span className="text-[11.5px] text-mute">
                تراکنش خروجی واجد شرایطی با مانده بدون تخصیص برای این متخصص وجود ندارد.
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {eligibleTransactions.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="wallet"
                disabled={balance <= 0 || totalEntitlement <= 0}
                onClick={() => setTransactionsOpen(true)}
              >
                تخصیص تراکنش موجود
              </Button>
            )}
            <Button
              href={values.specialistId ? newTransactionHref : undefined}
              variant="outline"
              size="sm"
              icon="plus"
              disabled={!values.specialistId}
            >
              ایجاد تراکنش جدید
            </Button>
          </div>
        </div>

        {draftAllocations.length > 0 && (
          <div className="scrollbar-slim overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[840px] text-[12.5px]">
              <thead className="bg-sec text-[11px] text-mute">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">شماره تراکنش</th>
                  <th className="px-3 py-2 text-start font-medium">تاریخ</th>
                  <th className="px-3 py-2 text-start font-medium">روش</th>
                  <th className="px-3 py-2 text-end font-medium">مبلغ تراکنش</th>
                  <th className="px-3 py-2 text-end font-medium">مبلغ تخصیص‌یافته</th>
                  <th className="px-3 py-2 text-end font-medium">حذف تخصیص</th>
                </tr>
              </thead>
              <tbody>
                {draftAllocations.map((entry) => {
                  const transaction = transactions.data?.items.find(
                    (item) => item.id === entry.transactionId,
                  );
                  if (!transaction) return null;
                  return (
                    <tr key={entry.transactionId} className="border-t border-line bg-brand-soft/20">
                      <td className="px-3 py-2 font-medium text-fg tabular">
                        {transaction.number}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-fg2">
                        {formatDate(transaction.occurredAt)}
                      </td>
                      <td className="px-3 py-2">
                        <TransactionMethodBadge method={transaction.method} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end text-fg2 tabular">
                        {formatMoney(transaction.amount, { unit: false })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-medium text-fg tabular">
                        {formatMoney(entry.amount, { unit: false })}
                      </td>
                      <td className="px-3 py-2 text-end">
                        <button
                          type="button"
                          aria-label={`حذف تخصیص تراکنش ${transaction.number}`}
                          onClick={() =>
                            setDraftAllocations((current) =>
                              current.filter((item) => item.transactionId !== entry.transactionId),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-bad transition hover:bg-bad-soft"
                        >
                          <Icon name="x" size={11} />
                          حذف تخصیص
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {errors.allocations && <p className="text-[12px] text-bad">{errors.allocations}</p>}
      </FormSection>

      <FormSection title="خلاصه تسویه" description="محاسبه زنده از جلسات انتخاب‌شده">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Summary label="جمع درآمد خدمات" value={formatMoney(selectedRevenue)} />
          <Summary label="سهم متخصص" value={formatMoney(totalEntitlement)} tone="brand" />
          <Summary label="پرداخت‌شده" value={formatMoney(draftPaid)} tone="success" />
          <Summary label="مانده قابل پرداخت" value={formatMoney(balance)} tone="warning" />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-mute">
          <span>درصد سهم هر جلسه در رکورد تسویه ذخیره می‌شود.</span>
        </div>
      </FormSection>

      <SessionPickerModal
        open={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
        onConfirm={setSelectedSessions}
        sessions={pickerSessions}
        selectedIds={selectedSessions.map((item) => item.appointmentId)}
        mode="settlement"
        loading={sessions.isLoading || (sessionsOpen && !sessions.data && !sessions.error)}
        error={sessions.error}
        onRetry={sessions.refetch}
      />

      <TransactionPickerModal
        open={transactionsOpen}
        onClose={() => setTransactionsOpen(false)}
        onConfirm={(entries) => setDraftAllocations((current) => [...current, ...entries])}
        transactions={eligibleTransactions}
        mode="settlement"
        maxTotal={balance}
        loading={transactions.isLoading}
        error={transactions.error}
        onRetry={transactions.refetch}
      />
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
