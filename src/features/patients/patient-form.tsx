"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { toast } from "@/lib/toast-store";
import type { Patient } from "@/lib/api/types";
import { patientsApi } from "./api";

const FIELDS: FormField[] = [
  { key: "name", label: "نام و نام خانوادگی", required: true, placeholder: "نام مراجع" },
  { key: "phone", label: "شماره تماس", type: "tel", required: true, placeholder: "۰۹۱۲…" },
  { key: "birthDate", label: "تاریخ تولد", type: "date" },
  {
    key: "gender",
    label: "جنسیت",
    type: "select",
    options: [
      { value: "female", label: "زن" },
      { value: "male", label: "مرد" },
    ],
  },
  { key: "job", label: "شغل", placeholder: "شغل مراجع" },
  { key: "address", label: "آدرس", type: "textarea", span: 3, placeholder: "آدرس محل سکونت" },
];

export function PatientForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(`patients:detail:${editId}`, () => patientsApi.get(editId as string), {
    enabled: editing,
  });

  if (editing && detail.isLoading) return <FormSkeleton label="بارگذاری اطلاعات مراجع" />;
  if (editing && detail.error) return <FormSkeleton label="دریافت اطلاعات مراجع ناموفق بود" error />;

  return <PatientFormInner patient={detail.data} />;
}

function PatientFormInner({ patient }: { patient?: Patient }) {
  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        name: values.name,
        phone: values.phone,
        birthDate: values.birthDate || null,
        gender: (values.gender || "female") as "female" | "male",
        job: values.job ?? "",
        address: values.address ?? "",
      };
      return patient ? patientsApi.update(patient.id, body) : patientsApi.create(body);
    },
    {
      invalidate: ["patients", "dashboard:summary"],
      onSuccess: () =>
        toast.success(patient ? "اطلاعات مراجع به‌روزرسانی شد." : "مراجع جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره اطلاعات مراجع ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={patient ? "ویرایش مراجع" : "افزودن مراجع"}
      description={patient ? "اطلاعات مراجع را به‌روزرسانی کنید." : "اطلاعات مراجع جدید را وارد کنید."}
      breadcrumb={[
        { label: "مراجعان", href: "/patients" },
        { label: patient ? patient.name : "مراجع جدید" },
      ]}
      cancelHref={patient ? `/patients/${patient.id}` : "/patients"}
      submitLabel={patient ? "ذخیره تغییرات" : "ثبت مراجع"}
      fields={FIELDS}
      initial={
        patient
          ? {
              name: patient.name,
              phone: patient.phone,
              birthDate: patient.birthDate ?? "",
              gender: patient.gender,
              job: patient.job,
              address: patient.address,
            }
          : { gender: "female" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
