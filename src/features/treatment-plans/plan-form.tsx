"use client";

import { useMemo, useState } from "react";
import type { Patient, PlanStatus, Specialist, TreatmentPlan } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { OPTIONS_LIMIT } from "@/components/ui";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { toast } from "@/lib/toast-store";
import { toLatinDigits } from "@/lib/format/numbers";
import { PLAN_STATUS, optionsOf } from "@/features/shared/status";
import { patientOption, specialistOption } from "@/features/shared/combobox-options";
import { patientsApi } from "@/features/patients/api";
import { specialistsApi } from "@/features/specialists/api";
import { plansApi } from "./api";

export function PlanForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(`plans:detail:${editId}`, () => plansApi.get(editId as string), {
    enabled: editing,
  });

  if (editing && detail.isLoading) {
    return <FormSkeleton label="آماده‌سازی فرم برنامه درمان" />;
  }
  if (editing && detail.error)
    return <FormSkeleton label="دریافت اطلاعات برنامه درمان ناموفق بود" error />;

  return <PlanFormInner plan={detail.data} />;
}

function PlanFormInner({ plan }: { plan?: TreatmentPlan }) {
  const [patientName, setPatientName] = useState(plan?.patientName ?? "");
  const [specialistName, setSpecialistName] = useState(plan?.specialistName ?? "");

  const fields = useMemo<FormField[]>(
    () => [
      {
        key: "title",
        label: "عنوان برنامه",
        required: true,
        placeholder: "مثلاً برنامه درمان اضطراب",
        span: 2,
      },
      {
        key: "patientId",
        label: "مراجع",
        type: "combobox",
        required: true,
        placeholder: "انتخاب مراجع",
        selectedLabel: plan?.patientName,
        fetchOptions: async (query: string) => {
          const result = await patientsApi.list({
            q: query,
            limit: OPTIONS_LIMIT,
            sort: "name-asc",
          });
          return { items: result.items.map(patientOption), total: result.total };
        },
        resolveOption: async (id: string) => patientOption(await patientsApi.get(id)),
        onSelect: (option) => setPatientName(option?.label ?? ""),
      },
      {
        key: "specialistId",
        label: "درمانگر",
        type: "combobox",
        required: true,
        placeholder: "انتخاب درمانگر",
        selectedLabel: plan?.specialistName,
        fetchOptions: async (query: string) => {
          const result = await specialistsApi.list({ q: query, limit: OPTIONS_LIMIT });
          return { items: result.items.map(specialistOption), total: result.total };
        },
        resolveOption: async (id: string) => specialistOption(await specialistsApi.get(id)),
        onSelect: (option) => setSpecialistName(option?.label ?? ""),
      },
      { key: "status", label: "وضعیت", type: "select", options: optionsOf(PLAN_STATUS) },
      { key: "sessionsCount", label: "تعداد جلسات", type: "number", required: true },
      { key: "startsAt", label: "تاریخ شروع", type: "date", required: true },
      {
        key: "notes",
        label: "یادداشت‌های درمانگر",
        type: "textarea",
        span: 3,
        placeholder: "توضیحات و نکات مهم برنامه…",
      },
    ],
    [plan?.patientName, plan?.specialistName],
  );

  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        title: values.title,
        patientId: values.patientId,
        patientName,
        specialistId: values.specialistId,
        specialistName,
        status: (values.status || "active") as PlanStatus,
        sessionsCount: Number(toLatinDigits(values.sessionsCount)) || 1,
        startsAt: values.startsAt,
        notes: values.notes ?? "",
      };
      return plan ? plansApi.update(plan.id, body) : plansApi.create(body);
    },
    {
      invalidate: ["plans", "dashboard:summary"],
      onSuccess: () =>
        toast.success(plan ? "برنامه درمان به‌روزرسانی شد." : "برنامه درمان ایجاد شد."),
      onError: (error) => toast.error("ذخیره برنامه درمان ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={plan ? "ویرایش برنامه درمان" : "افزودن برنامه درمان"}
      description={
        plan ? "اطلاعات برنامه درمان را به‌روزرسانی کنید." : "اطلاعات برنامه درمان جدید را وارد کنید."
      }
      breadcrumb={[
        { label: "برنامه‌های درمان", href: "/treatment-plans" },
        { label: plan ? "ویرایش" : "برنامه جدید" },
      ]}
      cancelHref={plan ? `/treatment-plans/${plan.id}` : "/treatment-plans"}
      submitLabel={plan ? "ذخیره تغییرات" : "ایجاد برنامه"}
      fields={fields}
      initial={
        plan
          ? {
              title: plan.title,
              patientId: plan.patientId,
              specialistId: plan.specialistId,
              status: plan.status,
              sessionsCount: String(plan.sessionsCount),
              startsAt: plan.startsAt,
              notes: plan.notes,
            }
          : { status: "active", sessionsCount: "12" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
