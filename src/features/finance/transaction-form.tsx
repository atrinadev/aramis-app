"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type {
  Invoice,
  Patient,
  Settlement,
  Specialist,
  TransactionDirection,
  TransactionMethod,
} from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  Button,
  Combobox,
  Field,
  FormGrid,
  OPTIONS_LIMIT,
  SegmentedTabs,
  Select,
  TextInput,
  Textarea,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { FormPage, FormSection } from "@/features/shared/form-page";
import { patientOption, specialistOption } from "@/features/shared/combobox-options";
import { TransactionDirectionBadge } from "@/features/shared/status";
import { toast } from "@/lib/toast-store";
import { formatMoney, toLatinDigits } from "@/lib/format/numbers";
import { invoiceBalance, settlementTotals } from "@/lib/finance/calculations";
import { patientsApi } from "@/features/patients/api";
import { specialistsApi } from "@/features/specialists/api";
import { financeApi, type TransactionInput } from "./api";

const METHOD_OPTIONS: { value: TransactionMethod; label: string }[] = [
  { value: "cash", label: "نقدی" },
  { value: "pos", label: "کارتخوان" },
  { value: "online", label: "درگاه آنلاین" },
  { value: "transfer", label: "انتقال بانکی" },
  { value: "card", label: "کارت به کارت" },
  { value: "other", label: "سایر" },
];

/**
 * Records an actual money movement and optionally allocates it to invoices
 * (incoming) or specialist settlements (outgoing).
 */
export function TransactionForm({
  patientId,
  specialistId,
  backHref = "/financial-docs",
  defaultDirection = "in",
  defaultTitle = "",
}: {
  patientId?: string;
  specialistId?: string;
  backHref?: string;
  defaultDirection?: TransactionDirection;
  defaultTitle?: string;
}) {
  const router = useRouter();
  const search = useSearchParams();
  const { session } = useSession();
  const canManageOutgoing = session?.role !== "reception";
  const queryPatientId = patientId ?? search.get("patientId") ?? "";
  const queryInvoiceId = search.get("invoiceId") ?? "";
  const querySettlementId = search.get("settlementId") ?? "";
  const querySpecialistId = specialistId ?? search.get("specialistId") ?? "";
  const lockedPatient = Boolean(queryPatientId);
  const lockedSpecialist = Boolean(querySpecialistId);
  const contextLocked = lockedPatient || lockedSpecialist;
  const directionLocked = contextLocked || !canManageOutgoing;
  const inferredDirection: TransactionDirection = lockedPatient
    ? "in"
    : lockedSpecialist
      ? "out"
      : querySettlementId || (querySpecialistId && !queryPatientId)
        ? "out"
        : defaultDirection;
  const initialDirection: TransactionDirection = canManageOutgoing ? inferredDirection : "in";

  const [direction, setDirection] = useState<TransactionDirection>(initialDirection);
  const [patientName, setPatientName] = useState("");
  const [specialistName, setSpecialistName] = useState("");
  const [values, setValues] = useState({
    patientId: queryPatientId,
    specialistId: querySpecialistId,
    occurredAt: new Date().toISOString(),
    title: defaultTitle || (initialDirection === "in" ? "دریافت وجه" : "پرداخت وجه"),
    amount: "",
    method: "cash" as TransactionMethod,
    notes: "",
  });
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prefilled, setPrefilled] = useState(false);

  const invoices = useQuery(
    `transaction:invoices:${values.patientId}`,
    () => financeApi.invoices({ patientId: values.patientId }),
    { enabled: direction === "in" && Boolean(values.patientId) },
  );
  const settlements = useQuery(
    `transaction:settlements:${values.specialistId}`,
    () => financeApi.settlements({ specialistId: values.specialistId }),
    { enabled: direction === "out" && Boolean(values.specialistId) },
  );

  useEffect(() => {
    if (!queryPatientId || patientName) return;
    patientsApi
      .get(queryPatientId)
      .then((patient) => setPatientName(patient.name))
      .catch(() => undefined);
  }, [queryPatientId, patientName]);

  useEffect(() => {
    if (!querySpecialistId || specialistName) return;
    specialistsApi
      .get(querySpecialistId)
      .then((specialist) => setSpecialistName(specialist.name))
      .catch(() => undefined);
  }, [querySpecialistId, specialistName]);

  const documentOptions = useMemo(() => {
    if (direction === "in") {
      return (invoices.data?.items ?? []).filter(
        (invoice) => invoice.status !== "cancelled" && invoiceBalance(invoice) > 0,
      );
    }
    return (settlements.data?.items ?? []).filter(
      (settlement) => settlement.status !== "cancelled" && settlementTotals(settlement).balance > 0,
    );
  }, [direction, invoices.data, settlements.data]);

  useEffect(() => {
    if (prefilled) return;
    if (queryInvoiceId && direction === "in" && invoices.data) {
      const invoice = invoices.data.items.find(
        (item) => item.id === queryInvoiceId || item.number === queryInvoiceId,
      );
      if (invoice) {
        const balance = invoiceBalance(invoice);
        setValues((current) => ({
          ...current,
          amount: current.amount || String(balance),
        }));
        setAllocations({ [invoice.id]: String(balance) });
        setPrefilled(true);
      }
    }
    if (querySettlementId && direction === "out" && settlements.data) {
      const settlement = settlements.data.items.find((item) => item.id === querySettlementId);
      if (settlement) {
        const balance = settlementTotals(settlement).balance;
        setValues((current) => ({
          ...current,
          amount: current.amount || String(balance),
        }));
        setAllocations({ [settlement.id]: String(balance) });
        setPrefilled(true);
      }
    }
  }, [direction, invoices.data, settlements.data, queryInvoiceId, querySettlementId, prefilled]);

  const amount = Number(toLatinDigits(values.amount)) || 0;
  const allocatedTotal = Object.values(allocations).reduce(
    (sum, value) => sum + (Number(toLatinDigits(value)) || 0),
    0,
  );
  const unallocated = Math.max(0, amount - allocatedTotal);

  const outstandingBalance = useMemo(() => {
    if (direction === "in") {
      return (invoices.data?.items ?? [])
        .filter((invoice) => invoice.status !== "cancelled")
        .reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
    }
    return (settlements.data?.items ?? [])
      .filter((settlement) => settlement.status !== "cancelled")
      .reduce((sum, settlement) => sum + settlementTotals(settlement).balance, 0);
  }, [direction, invoices.data, settlements.data]);

  const personSelected =
    direction === "in" ? Boolean(values.patientId) : Boolean(values.specialistId);

  const settleEntireBalance = () => {
    if (outstandingBalance <= 0) return;
    setValue("amount", String(outstandingBalance));
  };

  const setValue = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const switchDirection = (next: TransactionDirection) => {
    setDirection(next);
    setAllocations({});
    setValues((current) => ({
      ...current,
      patientId: next === "in" ? current.patientId : "",
      specialistId: next === "out" ? current.specialistId : "",
      title: next === "in" ? "دریافت وجه" : "پرداخت وجه",
    }));
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (direction === "in" && !values.patientId) nextErrors.patientId = "مراجع را انتخاب کنید.";
    if (direction === "out" && !values.specialistId)
      nextErrors.specialistId = "متخصص را انتخاب کنید.";
    if (amount <= 0) nextErrors.amount = "مبلغ معتبر وارد کنید.";
    if (!values.title.trim()) nextErrors.title = "شرح تراکنش را وارد کنید.";
    if (allocatedTotal > amount) nextErrors.allocations = "مجموع تخصیص‌ها از مبلغ تراکنش بیشتر است.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("لطفاً خطاهای فرم را برطرف کنید.");
      return;
    }

    const input: TransactionInput = {
      patientId: direction === "in" ? values.patientId : null,
      specialistId: direction === "out" ? values.specialistId : null,
      contextPatientId: lockedPatient ? values.patientId : undefined,
      contextSpecialistId: lockedSpecialist ? values.specialistId : undefined,
      occurredAt: values.occurredAt,
      title: values.title.trim(),
      amount,
      method: values.method,
      direction,
      notes: values.notes,
      createdBy: session?.user.name ?? "کاربر سیستم",
      allocations: Object.entries(allocations)
        .map(([documentId, raw]) => ({
          documentType: direction === "in" ? ("invoice" as const) : ("settlement" as const),
          documentId,
          amount: Number(toLatinDigits(raw)) || 0,
        }))
        .filter((entry) => entry.amount > 0),
    };

    void mutation.run(input);
  };

  const mutation = useMutation(financeApi.createTransaction, {
    invalidate: ["transactions", "invoices", "settlements", "finance", "dashboard", "appointments"],
    onSuccess: (result) => {
      toast.success("تراکنش ثبت شد.");
      if (result) router.push(`/financial-docs/transaction/${result.id}`);
    },
    onError: (error) => toast.error("ثبت تراکنش ناموفق بود.", error.message),
  });

  return (
    <FormPage
      title="ثبت تراکنش"
      description="تراکنش نشان‌دهنده جابه‌جایی واقعی پول است. در صورت نیاز می‌توانید آن را به فاکتور یا تسویه تخصیص دهید."
      breadcrumb={[{ label: "اسناد مالی", href: backHref }, { label: "تراکنش جدید" }]}
      onSubmit={submit}
      cancelHref={backHref}
      pending={mutation.isPending}
      submitLabel="ثبت تراکنش"
    >
      <FormSection title="اطلاعات تراکنش" description="نوع، طرف حساب، مبلغ و روش پرداخت">
        <FormGrid columns={2}>
          <Field
            label={
              <span className="inline-flex items-center gap-1.5">
                نوع تراکنش
                {directionLocked && <Badge tone="neutral">قفل‌شده</Badge>}
              </span>
            }
            required
            htmlFor="direction"
            description={
              lockedPatient
                ? "از پروفایل مراجع: نوع تراکنش دریافت از مراجع و قابل تغییر نیست."
                : lockedSpecialist
                  ? "از پروفایل متخصص: نوع تراکنش پرداخت به متخصص و قابل تغییر نیست."
                  : !canManageOutgoing
                    ? "نقش پذیرش فقط مجاز به ثبت دریافت از مراجع است."
                    : undefined
            }
          >
            {!directionLocked ? (
              <SegmentedTabs
                ariaLabel="نوع تراکنش"
                value={direction}
                onChange={switchDirection}
                items={[
                  { value: "in", label: "دریافت از مراجع" },
                  { value: "out", label: "پرداخت به متخصص" },
                ]}
              />
            ) : (
              <div className="flex h-10 items-center rounded-lg border border-fieldline bg-field px-3">
                <TransactionDirectionBadge direction={direction} />
                <span className="ms-2 text-[11px] text-mute">قابل تغییر نیست</span>
              </div>
            )}
          </Field>

          <Field label="روش پرداخت" htmlFor="method">
            <Select
              id="method"
              options={METHOD_OPTIONS}
              value={values.method}
              onChange={(event) => setValue("method", event.target.value as TransactionMethod)}
            />
          </Field>

          {direction === "in" ? (
            <Field
              label={
                <span className="inline-flex items-center gap-1.5">
                  مراجع
                  {lockedPatient && <Badge tone="neutral">قفل‌شده</Badge>}
                </span>
              }
              required
              error={errors.patientId}
              htmlFor="patientId"
              description={
                lockedPatient ? "این مراجع از پروفایل انتخاب شده و قابل تغییر نیست." : undefined
              }
            >
              <Combobox<Patient>
                id="patientId"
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
                onChange={(value, option) => {
                  setPatientName(option?.label ?? "");
                  setValues((current) => ({ ...current, patientId: value }));
                  setAllocations({});
                }}
              />
            </Field>
          ) : (
            <Field
              label={
                <span className="inline-flex items-center gap-1.5">
                  متخصص
                  {lockedSpecialist && <Badge tone="neutral">قفل‌شده</Badge>}
                </span>
              }
              required
              error={errors.specialistId}
              htmlFor="specialistId"
              description={
                lockedSpecialist ? "این متخصص از پروفایل انتخاب شده و قابل تغییر نیست." : undefined
              }
            >
              <Combobox<Specialist>
                id="specialistId"
                value={values.specialistId}
                placeholder="انتخاب متخصص"
                searchPlaceholder="جستجوی نام متخصص…"
                selectedLabel={specialistName}
                fetchOptions={async (query) => {
                  const result = await specialistsApi.list({ q: query, limit: OPTIONS_LIMIT });
                  return { items: result.items.map(specialistOption), total: result.total };
                }}
                resolveOption={async (id) => specialistOption(await specialistsApi.get(id))}
                invalid={Boolean(errors.specialistId)}
                disabled={lockedSpecialist}
                onChange={(value, option) => {
                  setSpecialistName(option?.label ?? "");
                  setValues((current) => ({ ...current, specialistId: value }));
                  setAllocations({});
                }}
              />
            </Field>
          )}

          <Field
            label="مبلغ (تومان)"
            required
            error={errors.amount}
            htmlFor="amount"
            description={
              !personSelected
                ? undefined
                : outstandingBalance > 0
                  ? `مانده باز ${direction === "in" ? "فاکتورهای" : "تسویه‌های"} این ${
                      direction === "in" ? "مراجع" : "متخصص"
                    }: ${formatMoney(outstandingBalance)}`
                  : "مانده باز قابل تسویه‌ای برای این شخص وجود ندارد."
            }
          >
            <div className="flex items-center gap-2">
              <TextInput
                id="amount"
                inputMode="numeric"
                placeholder="۰"
                value={values.amount}
                invalid={Boolean(errors.amount)}
                onChange={(event) => setValue("amount", event.target.value)}
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                disabled={!personSelected || outstandingBalance <= 0}
                title={
                  outstandingBalance > 0
                    ? `پر کردن مبلغ با کل مانده باز (${formatMoney(outstandingBalance)})`
                    : "مانده باز قابل تسویه‌ای وجود ندارد."
                }
                onClick={settleEntireBalance}
              >
                تسویه کل مانده
              </Button>
            </div>
          </Field>

          <Field label="تاریخ" htmlFor="occurredAt">
            <DateField
              id="occurredAt"
              value={values.occurredAt}
              onChange={(iso) => setValue("occurredAt", iso)}
            />
          </Field>

          <Field label="شرح" required error={errors.title} htmlFor="title">
            <TextInput
              id="title"
              placeholder={direction === "in" ? "مثلاً دریافت وجه جلسه" : "مثلاً پرداخت سهم متخصص"}
              value={values.title}
              invalid={Boolean(errors.title)}
              onChange={(event) => setValue("title", event.target.value)}
            />
          </Field>

          <Field label="یادداشت" htmlFor="notes" className="sm:col-span-2">
            <Textarea
              id="notes"
              rows={2}
              placeholder="توضیحات اختیاری…"
              value={values.notes}
              onChange={(event) => setValue("notes", event.target.value)}
            />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection
        title={direction === "in" ? "تخصیص به فاکتورها" : "تخصیص به تسویه‌ها"}
        description="مبلغ تخصیص هر سند را مشخص کنید؛ تخصیص نباید از مانده سند یا مبلغ تراکنش بیشتر شود."
      >
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full min-w-[720px] text-[12.5px]">
            <thead className="bg-sec text-[11px] text-mute">
              <tr>
                <th className="px-3 py-2 text-start font-medium">سند</th>
                <th className="px-3 py-2 text-start font-medium">طرف حساب</th>
                <th className="px-3 py-2 text-end font-medium">مبلغ سند</th>
                <th className="px-3 py-2 text-end font-medium">پرداخت‌شده</th>
                <th className="px-3 py-2 text-end font-medium">مانده</th>
                <th className="px-3 py-2 text-start font-medium">تخصیص از این تراکنش</th>
              </tr>
            </thead>
            <tbody>
              {documentOptions.map((document) => {
                const isInvoice = direction === "in";
                const invoice = document as Invoice;
                const settlement = document as Settlement;
                const balance = isInvoice
                  ? invoiceBalance(invoice)
                  : settlementTotals(settlement).balance;
                const otherDrafts =
                  allocatedTotal - (Number(toLatinDigits(allocations[document.id] ?? "")) || 0);
                const maxForRow = Math.max(0, Math.min(balance, amount - otherDrafts));
                return (
                  <tr key={document.id} className="border-t border-line">
                    <td className="px-3 py-2 font-medium text-fg tabular">{document.number}</td>
                    <td className="px-3 py-2 text-fg2">
                      {isInvoice ? invoice.patientName : settlement.specialistName}
                    </td>
                    <td className="px-3 py-2 text-end text-fg2 tabular">
                      {formatMoney(isInvoice ? invoice.total : settlement.totalEntitlement, {
                        unit: false,
                      })}
                    </td>
                    <td className="px-3 py-2 text-end text-fg2 tabular">
                      {formatMoney(document.paid, { unit: false })}
                    </td>
                    <td className="px-3 py-2 text-end font-medium text-fg tabular">
                      {formatMoney(balance, { unit: false })}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <TextInput
                          aria-label={`تخصیص به ${document.number}`}
                          inputMode="numeric"
                          placeholder="۰"
                          value={allocations[document.id] ?? ""}
                          onChange={(event) =>
                            setAllocations((current) => ({
                              ...current,
                              [document.id]: event.target.value,
                            }))
                          }
                          className="h-8 w-[120px]"
                        />
                        <span className="text-[10.5px] text-soft">
                          حداکثر {formatMoney(maxForRow, { unit: false })}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {documentOptions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-[12.5px] text-mute">
                    {direction === "in"
                      ? values.patientId
                        ? "فاکتور باز برای این مراجع وجود ندارد."
                        : "ابتدا مراجع را انتخاب کنید."
                      : values.specialistId
                        ? "تسویه باز برای این متخصص وجود ندارد."
                        : "ابتدا متخصص را انتخاب کنید."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
          <Badge tone={allocatedTotal > 0 ? "brand" : "neutral"}>
            تخصیص‌شده: {formatMoney(allocatedTotal)}
          </Badge>
          <Badge tone={unallocated > 0 ? "warning" : "success"}>
            بدون تخصیص: {formatMoney(unallocated)}
          </Badge>
          {errors.allocations && <span className="text-bad">{errors.allocations}</span>}
        </div>
      </FormSection>
    </FormPage>
  );
}
