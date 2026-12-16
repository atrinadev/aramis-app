"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { toast } from "@/lib/toast-store";
import type { ActiveStatus, ClinicAdmin } from "@/lib/api/types";
import { ACTIVE_STATUS, optionsOf } from "@/features/shared/status";
import { adminsApi } from "./api";

const FIELDS: FormField[] = [
  { key: "name", label: "نام و نام خانوادگی", required: true, placeholder: "نام مدیر" },
  { key: "phone", label: "شماره تماس", type: "tel", required: true, placeholder: "۰۹۱۲…" },
  {
    key: "role",
    label: "نقش",
    type: "select",
    required: true,
    options: [
      { value: "clinic-admin", label: "مدیر کلینیک" },
      { value: "finance", label: "مدیر مالی" },
    ],
  },
  { key: "status", label: "وضعیت", type: "select", options: optionsOf(ACTIVE_STATUS) },
];

export function AdminForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(`admins:detail:${editId}`, () => adminsApi.get(editId as string), {
    enabled: editing,
  });

  if (editing && detail.isLoading) return <FormSkeleton label="بارگذاری اطلاعات مدیر" />;
  if (editing && detail.error) return <FormSkeleton label="دریافت اطلاعات مدیر ناموفق بود" error />;

  return <AdminFormInner admin={detail.data} />;
}

function AdminFormInner({ admin }: { admin?: ClinicAdmin }) {
  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        name: values.name,
        phone: values.phone,
        role: (values.role || "clinic-admin") as "clinic-admin" | "finance",
        status: (values.status || "active") as ActiveStatus,
      };
      return admin ? adminsApi.update(admin.id, body) : adminsApi.create(body);
    },
    {
      invalidate: "admins",
      onSuccess: () => toast.success(admin ? "اطلاعات مدیر به‌روزرسانی شد." : "مدیر جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره اطلاعات مدیر ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={admin ? "ویرایش مدیر" : "افزودن مدیر"}
      description={admin ? "اطلاعات مدیر را به‌روزرسانی کنید." : "اطلاعات مدیر جدید را وارد کنید."}
      breadcrumb={[
        { label: "مدیران", href: "/admins" },
        { label: admin ? admin.name : "مدیر جدید" },
      ]}
      cancelHref="/admins"
      submitLabel={admin ? "ذخیره تغییرات" : "ثبت مدیر"}
      fields={FIELDS}
      initial={
        admin
          ? { name: admin.name, phone: admin.phone, role: admin.role, status: admin.status }
          : { role: "clinic-admin", status: "active" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
