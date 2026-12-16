"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { toast } from "@/lib/toast-store";
import type { ActiveStatus, Specialist } from "@/lib/api/types";
import { toLatinDigits } from "@/lib/format/numbers";
import { ACTIVE_STATUS, optionsOf } from "@/features/shared/status";
import { specialistsApi } from "./api";

const SPECIALTIES = ["روانشناس بالینی", "روانپزشک", "مشاور خانواده", "روانشناس کودک", "زوج‌درمانگر"];

const FIELDS: FormField[] = [
  { key: "name", label: "نام و نام خانوادگی", required: true, placeholder: "نام متخصص" },
  { key: "specialty", label: "تخصص", type: "select", required: true, options: SPECIALTIES },
  { key: "phone", label: "شماره تماس", type: "tel", required: true, placeholder: "۰۹۱۲…" },
  { key: "licenseNo", label: "شماره نظام روانشناسی", placeholder: "۱۲۳۴۵" },
  { key: "clinicSharePct", label: "درصد سهم کلینیک", type: "number", placeholder: "۳۰" },
  { key: "status", label: "وضعیت", type: "select", options: optionsOf(ACTIVE_STATUS) },
];

export function SpecialistForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(
    `specialists:detail:${editId}`,
    () => specialistsApi.get(editId as string),
    { enabled: editing },
  );

  if (editing && detail.isLoading) return <FormSkeleton label="بارگذاری اطلاعات متخصص" />;
  if (editing && detail.error) return <FormSkeleton label="دریافت اطلاعات متخصص ناموفق بود" error />;

  return <SpecialistFormInner specialist={detail.data} />;
}

function SpecialistFormInner({ specialist }: { specialist?: Specialist }) {
  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        name: values.name,
        specialty: values.specialty,
        phone: values.phone,
        licenseNo: values.licenseNo ?? "",
        clinicSharePct: Number(toLatinDigits(values.clinicSharePct)) || 0,
        status: (values.status || "active") as ActiveStatus,
      };
      return specialist ? specialistsApi.update(specialist.id, body) : specialistsApi.create(body);
    },
    {
      invalidate: "specialists",
      onSuccess: () =>
        toast.success(specialist ? "اطلاعات متخصص به‌روزرسانی شد." : "متخصص جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره اطلاعات متخصص ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={specialist ? "ویرایش متخصص" : "افزودن متخصص"}
      description={
        specialist ? "اطلاعات متخصص را به‌روزرسانی کنید." : "اطلاعات متخصص جدید را وارد کنید."
      }
      breadcrumb={[
        { label: "متخصصین", href: "/specialists" },
        { label: specialist ? specialist.name : "متخصص جدید" },
      ]}
      cancelHref={specialist ? `/specialists/${specialist.id}` : "/specialists"}
      submitLabel={specialist ? "ذخیره تغییرات" : "ثبت متخصص"}
      fields={FIELDS}
      initial={
        specialist
          ? {
              name: specialist.name,
              specialty: specialist.specialty,
              phone: specialist.phone,
              licenseNo: specialist.licenseNo,
              clinicSharePct: String(specialist.clinicSharePct),
              status: specialist.status,
            }
          : { status: "active", clinicSharePct: "20" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
