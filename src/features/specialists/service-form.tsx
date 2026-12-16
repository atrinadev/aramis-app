"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { toast } from "@/lib/toast-store";
import type { ActiveStatus, Service } from "@/lib/api/types";
import { toLatinDigits } from "@/lib/format/numbers";
import { ACTIVE_STATUS, optionsOf } from "@/features/shared/status";
import { specialistsApi } from "./api";

const FIELDS: FormField[] = [
  {
    key: "title",
    label: "عنوان خدمت",
    required: true,
    placeholder: "مثلاً جلسه مشاوره فردی",
    span: 2,
  },
  { key: "durationMin", label: "مدت جلسه (دقیقه)", type: "number", required: true },
  { key: "price", label: "مبلغ (تومان)", type: "number", required: true },
  { key: "status", label: "وضعیت", type: "select", options: optionsOf(ACTIVE_STATUS) },
];

export function ServiceForm({ specialistId, editId }: { specialistId: string; editId?: string }) {
  const editing = Boolean(editId);
  const list = useQuery(`services:${specialistId}`, () => specialistsApi.services(specialistId), {
    enabled: editing,
  });

  if (editing && list.isLoading) return <FormSkeleton label="بارگذاری خدمت" />;

  const service = list.data?.items.find((item) => item.id === editId);
  return <ServiceFormInner specialistId={specialistId} service={service} />;
}

function ServiceFormInner({ specialistId, service }: { specialistId: string; service?: Service }) {
  const back = `/specialists/${specialistId}/services`;
  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        title: values.title,
        durationMin: Number(toLatinDigits(values.durationMin)) || 50,
        price: Number(toLatinDigits(values.price)) || 0,
        status: (values.status || "active") as ActiveStatus,
      };
      return service
        ? specialistsApi.updateService(service.id, body)
        : specialistsApi.createService(specialistId, body);
    },
    {
      invalidate: `services:${specialistId}`,
      onSuccess: () => toast.success(service ? "خدمت به‌روزرسانی شد." : "خدمت جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره خدمت ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={service ? "ویرایش خدمت" : "افزودن خدمت"}
      description="خدمات قابل ارائه توسط این متخصص و مبلغ آن‌ها"
      breadcrumb={[
        { label: "متخصصین", href: "/specialists" },
        { label: `پنل متخصص`, href: `/specialists/${specialistId}` },
        { label: "خدمات", href: back },
        { label: service ? "ویرایش" : "خدمت جدید" },
      ]}
      cancelHref={back}
      sectionTitle="مشخصات خدمت"
      fields={FIELDS}
      initial={
        service
          ? {
              title: service.title,
              durationMin: String(service.durationMin),
              price: String(service.price),
              status: service.status,
            }
          : { status: "active", durationMin: "50" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
