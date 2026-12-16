"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Invoice, Patient, Transaction } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Combobox,
  Field,
  FormGrid,
  OPTIONS_LIMIT,
  Select,
  TextInput,
  Textarea,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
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
import { SessionSelector, type SelectableSession } from "./components/session-selector";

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
    discountType: invoice?.discountType ?? "fixed",
    discountValue: invoice ? String(invoice.discountValue) : "0",
  });
  const [selectedIds, setSelectedIds] = useState<string[]>(
    invoice?.items.map((item) => item.appointmentId) ?? [],
  );
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (invoice || !values.patientId) return;
    let cancelled = false;
    patientsApi
      .get(values.patientId)
      .then((data) => {
        if (!cancelled) {
          setPatientName(data.name);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [invoice, values.patientId]);

  const eligible = useQuery(
    `invoice:eligible:${values.patientId}`,
    () =>
      appointmentsApi.list({
        patientId: values.patientId,
        invoiceable: true,
        status: "done",
        sort: "date-asc",
      }),
    { enabled: Boolean(values.patientId) },
  );

  const transactions = useQuery(
    `invoice:payments:${values.patientId}`,
    () => financeApi.transactions({ patientId: values.patientId, direction: "in" }),
    { enabled: Boolean(values.patientId) },
  );

  const sessions = useMemo<SelectableSession[]>(() => {
    const map = new Map<string, SelectableSession>();
    for (const item of invoice?.items ?? []) {
      map.set(item.appointmentId, {
        appointmentId: item.appointmentId,
        serviceTitle: item.serviceTitle,
        startsAt: item.startsAt,
        amount: item.amount,
        specialistName: item.specialistName,
      });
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

  const selectedSessions = sessions.filter((session) =>
    selectedIds.includes(session.appointmentId),
  );
  const subtotal = selectedSessions.reduce((sum, session) => sum + session.amount, 0);
  const discountValue = Number(toLatinDigits(values.discountValue)) || 0;
  const discount = invoiceDiscountAmount(subtotal, values.discountType, discountValue);
  const total = invoiceFinalAmount(subtotal, values.discountType, discountValue);

  const draftAllocationTotal = Object.values(allocations).reduce(
    (sum, value) => sum + (Number(toLatinDigits(value)) || 0),
    0,
  );
  const paid = (invoice?.paid ?? 0) + draftAllocationTotal;
  const balance = Math.max(0, total - paid);

  const setValue = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const selectPatient = (id: string, option?: { label: string }) => {
    setValues((current) => ({ ...current, patientId: id }));
    setPatientName(option?.label ?? "");
    setSelectedIds([]);
    setAllocations({});
    setErrors({});
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!values.patientId) nextErrors.patientId = "مراجع را انتخاب کنید.";
    if (selectedIds.length === 0) nextErrors.sessions = "حداقل یک جلسه انتخاب کنید.";
    if (values.discountType === "percent" && discountValue > 100)
      nextErrors.discountValue = "درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.";
    if (paid > total) nextErrors.allocations = "مجموع پرداخت‌ها نمی‌تواند از مبلغ فاکتور بیشتر باشد.";
    if (invoice && invoice.paid > total)
      nextErrors.sessions = "مبلغ فاکتور از پرداخت‌های ثبت‌شده کمتر است.";

    for (const [transactionId, raw] of Object.entries(allocations)) {
      const amount = Number(toLatinDigits(raw)) || 0;
      if (amount <= 0) continue;
      const transaction = transactions.data?.items.find((item) => item.id === transactionId);
      if (transaction && amount > transactionUnallocated(transaction)) {
        nextErrors.allocations = "مبلغ تخصیص از مانده یکی از تراکنش‌ها بیشتر است.";
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("لطفاً خطاهای فرم را برطرف کنید.");
      return;
    }

    const payload: InvoiceInput = {
      patientId: values.patientId,
      issuedAt: values.issuedAt,
      dueDate: values.dueDate,
      appointmentIds: selectedIds,
      discountType: values.discountType,
      discountValue,
      notes: values.notes,
      actor: session?.user.name ?? "کاربر سیستم",
      allocations: Object.entries(allocations)
        .map(([transactionId, raw]) => ({
          transactionId,
          amount: Number(toLatinDigits(raw)) || 0,
        }))
        .filter((entry) => entry.amount > 0),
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

  return (
    <FormPage
      title={invoice ? `ویرایش فاکتور ${invoice.number}` : "صدور فاکتور"}
      description={
        invoice
          ? "جلسات، تخفیف و پرداخت‌های فاکتور را ویرایش کنید؛ تراکنش‌های قبلی دست‌نخورده می‌مانند."
          : "جلسات انجام‌شده را انتخاب کنید، تخفیف بدهید و در صورت نیاز پرداخت‌ها را تخصیص دهید."
      }
      breadcrumb={[
        { label: "فاکتورها", href: backHref },
        { label: invoice ? invoice.number : "فاکتور جدید" },
      ]}
      onSubmit={submit}
      cancelHref={backHref}
      pending={mutation.isPending}
      submitLabel={invoice ? "ذخیره تغییرات" : "ایجاد فاکتور"}
    >
      <FormSection title="اطلاعات فاکتور" description="مراجع، تاریخ صدور و سررسید">
        <FormGrid columns={2}>
          <Field label="مراجع" required error={errors.patientId} htmlFor="invoice-patient">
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
        title="خدمات و جلسات"
        description="فقط جلسات انجام‌شده و صورت‌حساب‌نشده قابل انتخاب هستند. جلسات بر اساس نوع خدمت گروه‌بندی شده‌اند."
      >
        <SessionSelector
          sessions={sessions}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          mode="invoice"
          emptyText={
            values.patientId
              ? "جلسه انجام‌شده و صورت‌حساب‌نشده‌ای برای این مراجع وجود ندارد."
              : "ابتدا مراجع را انتخاب کنید."
          }
        />
        {errors.sessions && <p className="text-[12px] text-bad">{errors.sessions}</p>}
      </FormSection>

      <FormSection
        title="پرداخت‌ها و تخصیص تراکنش‌ها"
        description="انتخاب تراکنش به معنی تخصیص کل مبلغ نیست؛ مبلغ هر تخصیص را مشخص کنید."
      >
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full min-w-[760px] text-[12.5px]">
            <thead className="bg-sec text-[11px] text-mute">
              <tr>
                <th className="px-3 py-2 text-start font-medium">شماره</th>
                <th className="px-3 py-2 text-start font-medium">تاریخ</th>
                <th className="px-3 py-2 text-start font-medium">روش</th>
                <th className="px-3 py-2 text-end font-medium">مبلغ تراکنش</th>
                <th className="px-3 py-2 text-end font-medium">تخصیص‌یافته</th>
                <th className="px-3 py-2 text-end font-medium">مانده</th>
                <th className="px-3 py-2 text-start font-medium">تخصیص به این فاکتور</th>
              </tr>
            </thead>
            <tbody>
              {(transactions.data?.items ?? []).map((transaction) => {
                const allocatedToInvoice =
                  invoice?.items.length &&
                  transaction.allocations
                    .filter(
                      (allocation) =>
                        allocation.documentType === "invoice" &&
                        allocation.documentId === invoice.id,
                    )
                    .reduce((sum, allocation) => sum + allocation.amount, 0);
                const unallocated = transactionUnallocated(transaction);
                const maxForRow = Math.max(
                  0,
                  Math.min(
                    unallocated,
                    total -
                      (invoice?.paid ?? 0) -
                      (draftAllocationTotal -
                        (Number(toLatinDigits(allocations[transaction.id] ?? "")) || 0)),
                  ),
                );
                return (
                  <tr key={transaction.id} className="border-t border-line">
                    <td className="px-3 py-2 font-medium text-fg tabular">{transaction.number}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-fg2">
                      {formatDate(transaction.occurredAt)}
                    </td>
                    <td className="px-3 py-2">
                      <TransactionMethodBadge method={transaction.method} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-end tabular">
                      {formatMoney(transaction.amount, { unit: false })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-end text-fg2 tabular">
                      {formatMoney(allocatedToInvoice || 0, { unit: false })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-end text-fg2 tabular">
                      {formatMoney(unallocated, { unit: false })}
                    </td>
                    <td className="px-3 py-2">
                      {unallocated > 0 && invoice?.status !== "cancelled" ? (
                        <div className="flex items-center gap-2">
                          <TextInput
                            aria-label={`مبلغ تخصیص از تراکنش ${transaction.number}`}
                            inputMode="numeric"
                            value={allocations[transaction.id] ?? ""}
                            placeholder="۰"
                            onChange={(event) =>
                              setAllocations((current) => ({
                                ...current,
                                [transaction.id]: event.target.value,
                              }))
                            }
                            className="h-8 w-[120px]"
                          />
                          <span className="text-[10.5px] text-soft">
                            حداکثر {formatMoney(maxForRow, { unit: false })}
                          </span>
                        </div>
                      ) : (
                        <span className="text-mute">
                          {allocatedToInvoice ? "تخصیص ثبت‌شده" : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {(transactions.data?.items.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-[12.5px] text-mute">
                    تراکنش ورودی برای این مراجع ثبت نشده است. ابتدا یک تراکنش ثبت کنید.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {errors.allocations && <p className="text-[12px] text-bad">{errors.allocations}</p>}
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-mute">
          <span>جمع تخصیص‌های جدید:</span>
          <span className="font-semibold text-fg tabular">{formatMoney(draftAllocationTotal)}</span>
          <Button href="/financial-docs/new" variant="link" size="sm" iconEnd="left">
            ثبت تراکنش جدید
          </Button>
        </div>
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
              <span className="text-mute">جمع خدمات</span>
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
            <Badge tone={balance === 0 ? "success" : paid > 0 ? "warning" : "danger"}>
              {balance === 0 ? "تسویه کامل" : paid > 0 ? "پرداخت جزئی" : "پرداخت نشده"}
            </Badge>
          </Card>
        </div>
      </FormSection>
    </FormPage>
  );
}
