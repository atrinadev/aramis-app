"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Invoice, Patient, Transaction, TransactionAllocation } from "@/lib/api/types";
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
  Select,
  TextInput,
  Textarea,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { Icon } from "@/components/icons";
import { FormPage, FormSection, FormSkeleton } from "@/features/shared/form-page";
import { patientOption } from "@/features/shared/combobox-options";
import { TransactionMethodBadge } from "@/features/shared/status";
import { toast } from "@/lib/toast-store";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, toLatinDigits } from "@/lib/format/numbers";
import {
  invoiceDiscountAmount,
  invoiceFinalAmount,
  transactionUnallocated,
} from "@/lib/finance/calculations";
import { appointmentsApi } from "@/features/appointments/api";
import { patientsApi } from "@/features/patients/api";
import { financeApi, type InvoiceInput } from "./api";
import { SelectedSessionsList } from "./components/selected-sessions-list";
import type { SelectableSession } from "./components/session-selector";
import { SessionPickerModal } from "./components/session-picker-modal";
import {
  TransactionPickerModal,
  type TransactionAllocationDraft,
} from "./components/transaction-picker-modal";

export function InvoiceForm({
  editId,
  patientId,
  backHref = "/invoices",
}: {
  editId?: string;
  patientId?: string;
  backHref?: string;
}) {
  const editing = Boolean(editId);
  const detail = useQuery(`invoices:detail:${editId}`, () => financeApi.invoice(editId as string), {
    enabled: editing,
  });

  if (editing && detail.isLoading) {
    return <FormSkeleton label="بارگذاری فاکتور" />;
  }
  if (editing && detail.error) {
    return <FormSkeleton label="دریافت اطلاعات فاکتور ناموفق بود" error />;
  }

  return <InvoiceFormInner invoice={detail.data} patientId={patientId} backHref={backHref} />;
}

function invoiceLineToSession(invoice: Invoice): SelectableSession[] {
  return invoice.items.map((item) => ({
    appointmentId: item.appointmentId,
    serviceTitle: item.serviceTitle,
    startsAt: item.startsAt,
    amount: item.amount,
    specialistName: item.specialistName,
  }));
}

function InvoiceFormInner({
  invoice,
  patientId,
  backHref,
}: {
  invoice?: Invoice;
  patientId?: string;
  backHref: string;
}) {
  const router = useRouter();
  const { session } = useSession();
  const lockedPatient = Boolean(invoice || patientId);
  const [patientName, setPatientName] = useState(invoice?.patientName ?? "");
  const [values, setValues] = useState({
    patientId: patientId ?? invoice?.patientId ?? "",
    issuedAt: invoice?.issuedAt ?? new Date().toISOString(),
    dueDate: invoice?.dueDate ?? null,
    notes: invoice?.notes ?? "",
    discountType: invoice?.discountType ?? ("fixed" as "fixed" | "percent"),
    discountValue: invoice ? String(invoice.discountValue) : "0",
  });
  const [selectedSessions, setSelectedSessions] = useState<SelectableSession[]>(
    invoice ? invoiceLineToSession(invoice) : [],
  );
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [transactionsOpen, setTransactionsOpen] = useState(false);
  const [draftAllocations, setDraftAllocations] = useState<TransactionAllocationDraft[]>([]);
  const [removedAllocationIds, setRemovedAllocationIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  /* Resolve explicitly supplied profile context. */
  useEffect(() => {
    if (invoice || !values.patientId) return;
    let cancelled = false;
    patientsApi
      .get(values.patientId)
      .then((data) => {
        if (!cancelled) setPatientName(data.name);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [invoice, values.patientId]);

  /* Eligible sessions are only fetched when the Add Sessions interface opens. */
  const eligible = useQuery(
    `invoice:eligible:${values.patientId}:${invoice?.id ?? "new"}`,
    () =>
      appointmentsApi.list({
        patientId: values.patientId,
        invoiceable: true,
        status: "done",
        sort: "date-asc",
      }),
    { enabled: sessionsOpen && Boolean(values.patientId) },
  );

  /* Existing patient transactions are needed to resolve current allocations and picker options. */
  const transactions = useQuery(
    `invoice:payments:${values.patientId}`,
    () => financeApi.transactions({ patientId: values.patientId, direction: "in" }),
    { enabled: Boolean(values.patientId) },
  );

  const pickerSessions = useMemo<SelectableSession[]>(() => {
    const map = new Map<string, SelectableSession>();
    for (const item of invoice ? invoiceLineToSession(invoice) : []) {
      map.set(item.appointmentId, item);
    }
    for (const appointment of eligible.data?.items ?? []) {
      map.set(appointment.id, {
        appointmentId: appointment.id,
        serviceTitle: appointment.serviceTitle,
        startsAt: appointment.startsAt,
        amount: appointment.amount,
        specialistName: appointment.specialistName,
      });
    }
    return [...map.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }, [invoice, eligible.data]);

  const invoiceAllocations = useMemo(() => {
    if (!invoice) return [];
    return (transactions.data?.items ?? []).flatMap((transaction) =>
      transaction.allocations
        .filter(
          (allocation) =>
            allocation.documentType === "invoice" && allocation.documentId === invoice.id,
        )
        .map((allocation) => ({ allocation, transaction })),
    );
  }, [invoice, transactions.data]);

  const removedTotal = invoiceAllocations
    .filter(({ allocation }) => removedAllocationIds.includes(allocation.id))
    .reduce((sum, { allocation }) => sum + allocation.amount, 0);

  const activeExistingAllocations = invoiceAllocations.filter(
    ({ allocation }) => !removedAllocationIds.includes(allocation.id),
  );

  const draftAllocationRows = draftAllocations.flatMap((entry) => {
    const transaction = transactions.data?.items.find((item) => item.id === entry.transactionId);
    return transaction ? [{ transaction, amount: entry.amount }] : [];
  });

  const documentTransactionIds = new Set([
    ...activeExistingAllocations.map(({ transaction }) => transaction.id),
    ...draftAllocations.map((entry) => entry.transactionId),
  ]);

  const eligibleTransactions = useMemo(
    () =>
      (transactions.data?.items ?? []).filter(
        (transaction) =>
          transactionUnallocated(transaction) > 0 && !documentTransactionIds.has(transaction.id),
      ),
    // Recompute when the patient's transactions or current document allocations change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions.data, activeExistingAllocations, draftAllocations],
  );

  const subtotal = selectedSessions.reduce((sum, session) => sum + session.amount, 0);
  const discountValue = Number(toLatinDigits(values.discountValue)) || 0;
  const discount = invoiceDiscountAmount(subtotal, values.discountType, discountValue);
  const total = invoiceFinalAmount(subtotal, values.discountType, discountValue);
  const draftTotal = draftAllocations.reduce((sum, entry) => sum + entry.amount, 0);
  const paid = (invoice?.paid ?? 0) - removedTotal + draftTotal;
  const balance = Math.max(0, total - paid);

  const setValue = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const selectPatient = (id: string, option?: { label: string }) => {
    setValues((current) => ({ ...current, patientId: id }));
    setPatientName(option?.label ?? "");
    setSelectedSessions([]);
    setDraftAllocations([]);
    setRemovedAllocationIds([]);
    setErrors({});
  };

  const removeSession = (appointmentId: string) => {
    setSelectedSessions((current) =>
      current.filter((session) => session.appointmentId !== appointmentId),
    );
    setErrors((current) => ({ ...current, sessions: "" }));
  };

  const removeExistingAllocation = (
    allocation: TransactionAllocation,
    transaction: Transaction,
  ) => {
    setRemovedAllocationIds((current) =>
      current.includes(allocation.id) ? current : [...current, allocation.id],
    );
    setErrors((current) => ({ ...current, allocations: "" }));
  };

  const removeDraftAllocation = (transactionId: string) => {
    setDraftAllocations((current) =>
      current.filter((entry) => entry.transactionId !== transactionId),
    );
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!values.patientId) nextErrors.patientId = "مراجع را انتخاب کنید.";
    if (selectedSessions.length === 0) nextErrors.sessions = "حداقل یک جلسه به فاکتور اضافه کنید.";
    if (values.discountType === "percent" && discountValue > 100)
      nextErrors.discountValue = "درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.";
    if (paid > total) nextErrors.allocations = "مجموع پرداخت‌ها نمی‌تواند از مبلغ فاکتور بیشتر باشد.";
    if (invoice && paid - draftTotal > total)
      nextErrors.sessions = "مبلغ فاکتور از پرداخت‌های ثبت‌شده کمتر است.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("لطفاً خطاهای فرم را برطرف کنید.");
      return;
    }

    const payload: InvoiceInput = {
      patientId: values.patientId,
      contextPatientId: lockedPatient ? values.patientId : undefined,
      issuedAt: values.issuedAt,
      dueDate: values.dueDate,
      appointmentIds: selectedSessions.map((session) => session.appointmentId),
      discountType: values.discountType,
      discountValue,
      notes: values.notes,
      actor: session?.user.name ?? "کاربر سیستم",
      allocations: draftAllocations.map((entry) => ({
        transactionId: entry.transactionId,
        amount: entry.amount,
      })),
      removeAllocationIds: removedAllocationIds,
    };

    void mutation.run(payload);
  };

  const mutation = useMutation(
    (input: InvoiceInput) =>
      invoice ? financeApi.updateInvoice(invoice.id, input) : financeApi.createInvoice(input),
    {
      invalidate: [
        "invoices",
        "transactions",
        "appointments",
        "finance",
        "dashboard",
        "settlements",
      ],
      onSuccess: (result) => {
        toast.success(invoice ? "فاکتور به‌روزرسانی شد." : "فاکتور جدید صادر شد.");
        if (result) router.push(`/invoices/${result.id}`);
      },
      onError: (error) => toast.error("ذخیره فاکتور ناموفق بود.", error.message),
    },
  );

  const newTransactionHref = `/financial-docs/new?patientId=${values.patientId}${
    invoice ? `&invoiceId=${invoice.id}` : ""
  }`;

  return (
    <FormPage
      title={invoice ? `ویرایش فاکتور ${invoice.number}` : "صدور فاکتور"}
      description={
        invoice
          ? "جلسات، تخفیف و تخصیص پرداخت‌های فاکتور را ویرایش کنید؛ تراکنش‌های قبلی حفظ می‌شوند."
          : "سند را خالی شروع کنید، جلسات دلخواه را اضافه کنید و در صورت نیاز تراکنش‌های موجود را تخصیص دهید."
      }
      breadcrumb={[
        { label: "اسناد مالی", href: "/financial-docs" },
        { label: invoice ? invoice.number : "فاکتور جدید" },
      ]}
      onSubmit={submit}
      cancelHref={backHref}
      pending={mutation.isPending}
      submitLabel={invoice ? "ذخیره تغییرات" : "ایجاد فاکتور"}
    >
      <FormSection title="اطلاعات فاکتور" description="مراجع، تاریخ صدور، سررسید و یادداشت">
        <FormGrid columns={2}>
          <Field
            label={
              <span className="inline-flex items-center gap-1.5">
                مراجع
                {lockedPatient && <Badge tone="neutral">قفل‌شده</Badge>}
              </span>
            }
            required
            error={errors.patientId}
            htmlFor="invoice-patient"
            description={
              lockedPatient ? "این مراجع از پروفایل یا سند فعلی آمده و قابل تغییر نیست." : undefined
            }
          >
            <Combobox<Patient>
              id="invoice-patient"
              value={values.patientId}
              placeholder="انتخاب مراجع"
              searchPlaceholder="جستجوی نام یا شماره مراجع…"
              selectedLabel={patientName}
              fetchOptions={async (query) => {
                const result = await patientsApi.list({
                  q: query,
                  limit: OPTIONS_LIMIT,
                  sort: "name-asc",
                });
                return { items: result.items.map(patientOption), total: result.total };
              }}
              resolveOption={async (id) => patientOption(await patientsApi.get(id))}
              invalid={Boolean(errors.patientId)}
              disabled={lockedPatient}
              onChange={(value, option) => selectPatient(value, option)}
            />
          </Field>

          <Field
            label="شماره فاکتور"
            htmlFor="invoice-number"
            description={invoice ? undefined : "پس از ایجاد به‌صورت خودکار تعیین می‌شود."}
          >
            <TextInput id="invoice-number" value={invoice?.number ?? "خودکار"} readOnly disabled />
          </Field>

          <Field label="تاریخ صدور" htmlFor="invoice-issued-at">
            <DateField
              id="invoice-issued-at"
              value={values.issuedAt}
              onChange={(iso) => setValue("issuedAt", iso)}
            />
          </Field>

          <Field label="تاریخ سررسید" htmlFor="invoice-due-date" description="اختیاری">
            <DateField
              id="invoice-due-date"
              value={values.dueDate}
              onChange={(iso) => setValue("dueDate", iso)}
            />
          </Field>
        </FormGrid>

        <Field label="یادداشت" htmlFor="invoice-notes">
          <Textarea
            id="invoice-notes"
            rows={3}
            placeholder="توضیحات فاکتور…"
            value={values.notes}
            onChange={(event) => setValue("notes", event.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection
        title="جلسات سند"
        description="سند به‌صورت خالی شروع می‌شود. جلسات واجد شرایط را از پنجره انتخاب جستجو و اضافه کنید."
      >
        {selectedSessions.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line bg-field/30 px-4 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-sec text-soft">
              <Icon name="calendar" size={20} />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-[13px] font-medium text-fg2">
                هنوز جلسه‌ای به این فاکتور اضافه نشده است.
              </p>
              <p className="text-[12px] text-mute">
                {values.patientId
                  ? "جلسات انجام‌شده و صورت‌حساب‌نشده این مراجع را انتخاب کنید."
                  : "ابتدا مراجع را انتخاب کنید تا جلسات قابل افزودن مشخص شوند."}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              icon="plus"
              disabled={!values.patientId}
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
                <span className="text-mute">جمع جلسات:</span>
                <span className="font-semibold text-fg tabular">{formatMoney(subtotal)}</span>
                <span className="text-[11px] text-soft">(برای حذف، جلسه را باز کنید)</span>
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
              mode="invoice"
              onRemove={removeSession}
            />
          </>
        )}
        {errors.sessions && <p className="text-[12px] text-bad">{errors.sessions}</p>}
      </FormSection>

      <FormSection
        title="تراکنش‌های تخصیص‌یافته"
        description="فقط تراکنش‌های موجود با مانده بدون تخصیص را می‌توانید به این فاکتور تخصیص دهید."
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-field/40 px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-fg2">
            <Badge tone={paid > 0 ? "success" : "neutral"}>
              {paid > 0 ? `پرداخت‌شده: ${formatMoney(paid)}` : "بدون پرداخت تخصیص‌یافته"}
            </Badge>
            {eligibleTransactions.length === 0 && values.patientId && (
              <span className="text-[11.5px] text-mute">
                تراکنش واجد شرایطی با مانده بدون تخصیص برای این مراجع وجود ندارد.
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
                disabled={balance <= 0 || total <= 0}
                onClick={() => setTransactionsOpen(true)}
              >
                تخصیص تراکنش موجود
              </Button>
            )}
            <Button
              href={values.patientId ? newTransactionHref : undefined}
              variant="outline"
              size="sm"
              icon="plus"
              disabled={!values.patientId}
            >
              ایجاد تراکنش جدید
            </Button>
          </div>
        </div>

        {(activeExistingAllocations.length > 0 || draftAllocationRows.length > 0) && (
          <div className="scrollbar-slim overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[860px] text-[12.5px]">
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
                {activeExistingAllocations.map(({ allocation, transaction }) => (
                  <tr key={allocation.id} className="border-t border-line">
                    <td className="px-3 py-2 font-medium text-fg tabular">{transaction.number}</td>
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
                      {formatMoney(allocation.amount, { unit: false })}
                    </td>
                    <td className="px-3 py-2 text-end">
                      <button
                        type="button"
                        aria-label={`حذف تخصیص تراکنش ${transaction.number}`}
                        onClick={() => removeExistingAllocation(allocation, transaction)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-bad transition hover:bg-bad-soft"
                      >
                        <Icon name="x" size={11} />
                        حذف تخصیص
                      </button>
                    </td>
                  </tr>
                ))}
                {draftAllocationRows.map(({ transaction, amount }) => (
                  <tr
                    key={`draft-${transaction.id}`}
                    className="border-t border-line bg-brand-soft/20"
                  >
                    <td className="px-3 py-2 font-medium text-fg tabular">{transaction.number}</td>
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
                      {formatMoney(amount, { unit: false })}
                    </td>
                    <td className="px-3 py-2 text-end">
                      <button
                        type="button"
                        aria-label={`حذف تخصیص تراکنش ${transaction.number}`}
                        onClick={() => removeDraftAllocation(transaction.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-bad transition hover:bg-bad-soft"
                      >
                        <Icon name="x" size={11} />
                        حذف تخصیص
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {errors.allocations && <p className="text-[12px] text-bad">{errors.allocations}</p>}
        {eligibleTransactions.length === 0 && values.patientId && paid === 0 && (
          <p className="flex items-center gap-1.5 text-[11.5px] text-mute">
            <Icon name="info" size={13} className="text-soft" />
            اگر پرداختی ثبت نشده، ابتدا تراکنش ورودی جدید ایجاد کنید و سپس آن را به فاکتور تخصیص
            دهید.
          </p>
        )}
      </FormSection>

      <FormSection
        title="خلاصه مالی"
        description="مبالغ به‌صورت زنده از جلسات و تخصیص‌ها محاسبه می‌شوند."
      >
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نوع تخفیف" htmlFor="invoice-discount-type">
                <Select
                  id="invoice-discount-type"
                  options={[
                    { value: "fixed", label: "مبلغ ثابت" },
                    { value: "percent", label: "درصدی" },
                  ]}
                  value={values.discountType}
                  onChange={(event) =>
                    setValue("discountType", event.target.value as "fixed" | "percent")
                  }
                />
              </Field>
              <Field
                label={values.discountType === "percent" ? "درصد تخفیف" : "مبلغ تخفیف (تومان)"}
                error={errors.discountValue}
                htmlFor="invoice-discount-value"
              >
                <TextInput
                  id="invoice-discount-value"
                  inputMode="numeric"
                  value={values.discountValue}
                  invalid={Boolean(errors.discountValue)}
                  onChange={(event) => setValue("discountValue", event.target.value)}
                />
              </Field>
            </div>
            <p className="mt-3 text-[11px] text-mute">
              تخفیف یک تراکنش نیست و هرگز به‌عنوان پرداخت ثبت نمی‌شود.
            </p>
          </Card>

          <Card className="flex flex-col gap-2 p-4 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-mute">جمع خدمات ({selectedSessions.length} جلسه)</span>
              <span className="font-medium text-fg tabular">{formatMoney(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-mute">تخفیف</span>
              <span className="font-medium text-warn tabular">− {formatMoney(discount)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-2">
              <span className="font-semibold text-fg">مبلغ نهایی فاکتور</span>
              <span className="text-[16px] font-bold text-fg tabular">{formatMoney(total)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-mute">پرداخت‌شده</span>
              <span className="font-medium text-ok tabular">{formatMoney(paid)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-mute">مانده</span>
              <span className="font-semibold text-bad tabular">{formatMoney(balance)}</span>
            </div>
            <Badge
              tone={
                total <= 0 ? "neutral" : balance === 0 ? "success" : paid > 0 ? "warning" : "danger"
              }
            >
              {total <= 0
                ? "بدون جلسه"
                : balance === 0
                  ? "تسویه کامل"
                  : paid > 0
                    ? "پرداخت جزئی"
                    : "پرداخت نشده"}
            </Badge>
          </Card>
        </div>
      </FormSection>

      <SessionPickerModal
        open={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
        onConfirm={setSelectedSessions}
        sessions={pickerSessions}
        selectedIds={selectedSessions.map((session) => session.appointmentId)}
        mode="invoice"
        loading={eligible.isLoading || (sessionsOpen && !eligible.data && !eligible.error)}
        error={eligible.error}
        onRetry={eligible.refetch}
      />

      <TransactionPickerModal
        open={transactionsOpen}
        onClose={() => setTransactionsOpen(false)}
        onConfirm={(entries) => setDraftAllocations((current) => [...current, ...entries])}
        transactions={eligibleTransactions}
        mode="invoice"
        maxTotal={balance}
        loading={transactions.isLoading}
        error={transactions.error}
        onRetry={transactions.refetch}
      />
    </FormPage>
  );
}
