"use client";

import { useMemo, useState } from "react";
import type { Assessment, Specialist } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { OPTIONS_LIMIT } from "@/components/ui";
import { FormSkeleton } from "@/features/shared/form-page";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { useMutation } from "@/lib/hooks/use-mutation";
import { toast } from "@/lib/toast-store";
import { toLatinDigits } from "@/lib/format/numbers";
import { APPOINTMENT_STATUS, PAYMENT_STATUS, optionsOf } from "@/features/shared/status";
import { specialistOption } from "@/features/shared/combobox-options";
import { specialistsApi } from "@/features/specialists/api";
import { assessmentsApi } from "./api";

const TYPES = ["MMPI", "MBTI", "بالینی", "هوش"];

export function AssessmentForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(
    `assessments:detail:${editId}`,
    () => assessmentsApi.get(editId as string),
    { enabled: editing },
  );

  if (editing && detail.isLoading) return <FormSkeleton label="آماده‌سازی فرم ارزیابی" />;
  if (editing && detail.error)
    return <FormSkeleton label="دریافت اطلاعات ارزیابی ناموفق بود" error />;

  return <AssessmentFormInner assessment={detail.data} />;
}

function AssessmentFormInner({ assessment }: { assessment?: Assessment }) {
  const [specialistName, setSpecialistName] = useState(assessment?.specialistName ?? "");

  const fields = useMemo<FormField[]>(
    () => [
      { key: "patientName", label: "نام و نام خانوادگی", required: true, placeholder: "نام مراجع" },
      { key: "phone", label: "شماره تماس", type: "tel", required: true, placeholder: "۰۹۱۲…" },
      {
        key: "specialistId",
        label: "متخصص",
        type: "combobox",
        required: true,
        placeholder: "انتخاب متخصص",
        selectedLabel: assessment?.specialistName,
        fetchOptions: async (query: string) => {
          const result = await specialistsApi.list({ q: query, limit: OPTIONS_LIMIT });
          return { items: result.items.map(specialistOption), total: result.total };
        },
        resolveOption: async (id: string) => specialistOption(await specialistsApi.get(id)),
        onSelect: (option) => setSpecialistName(option?.label ?? ""),
      },
      { key: "type", label: "نوع ارزیابی", type: "select", required: true, options: TYPES },
      { key: "startsAt", label: "تاریخ و ساعت", type: "datetime", required: true, span: 2 },
      { key: "amount", label: "مبلغ ارزیابی (تومان)", type: "number", required: true },
      {
        key: "status",
        label: "وضعیت برگزاری",
        type: "select",
        options: optionsOf(APPOINTMENT_STATUS),
      },
      {
        key: "paymentStatus",
        label: "وضعیت پرداخت",
        type: "select",
        options: optionsOf(PAYMENT_STATUS),
      },
    ],
    [assessment?.specialistName],
  );

  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        patientName: values.patientName,
        phone: values.phone,
        specialistId: values.specialistId,
        specialistName,
        type: values.type || "بالینی",
        startsAt: values.startsAt,
        status: (values.status || "scheduled") as Assessment["status"],
        paymentStatus: (values.paymentStatus || "unpaid") as Assessment["paymentStatus"],
        amount: Number(toLatinDigits(values.amount)) || 0,
      };
      return assessment ? assessmentsApi.update(assessment.id, body) : assessmentsApi.create(body);
    },
    {
      invalidate: "assessments",
      onSuccess: () =>
        toast.success(assessment ? "ارزیابی به‌روزرسانی شد." : "ارزیابی جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره ارزیابی ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={assessment ? "ویرایش ارزیابی" : "افزودن ارزیابی"}
      description={
        assessment ? "اطلاعات ارزیابی را به‌روزرسانی کنید." : "اطلاعات ارزیابی جدید را وارد کنید."
      }
      breadcrumb={[
        { label: "ارزیابی‌ها", href: "/assessments" },
        { label: assessment ? "ویرایش" : "ارزیابی جدید" },
      ]}
      cancelHref="/assessments"
      submitLabel={assessment ? "ذخیره تغییرات" : "ثبت ارزیابی"}
      fields={fields}
      initial={
        assessment
          ? {
              patientName: assessment.patientName,
              phone: assessment.phone,
              specialistId: assessment.specialistId,
              type: assessment.type,
              startsAt: assessment.startsAt,
              amount: String(assessment.amount),
              status: assessment.status,
              paymentStatus: assessment.paymentStatus,
            }
          : { status: "scheduled", paymentStatus: "unpaid" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
