"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { toast } from "@/lib/toast-store";
import type { ActiveStatus, StaffMember, UserRole } from "@/lib/api/types";
import { USER_ROLES } from "@/lib/auth/types";
import { ACTIVE_STATUS, optionsOf } from "@/features/shared/status";
import { staffApi } from "./api";

const FIELDS: FormField[] = [
  { key: "name", label: "نام و نام خانوادگی", required: true, placeholder: "نام پرسنل" },
  { key: "jobTitle", label: "سمت", required: true, placeholder: "مثلاً مسئول پذیرش" },
  { key: "phone", label: "شماره تماس", type: "tel", required: true, placeholder: "۰۹۱۲…" },
  {
    key: "accessLevel",
    label: "سطح دسترسی",
    type: "select",
    options: USER_ROLES.map((role) => ({ value: role.value, label: role.label })),
  },
  { key: "joinedAt", label: "تاریخ شروع همکاری", type: "date" },
  { key: "status", label: "وضعیت", type: "select", options: optionsOf(ACTIVE_STATUS) },
];

export function StaffForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(`staff:detail:${editId}`, () => staffApi.get(editId as string), {
    enabled: editing,
  });

  if (editing && detail.isLoading) return <FormSkeleton label="بارگذاری اطلاعات پرسنل" />;
  if (editing && detail.error) return <FormSkeleton label="دریافت اطلاعات پرسنل ناموفق بود" error />;

  return <StaffFormInner member={detail.data} />;
}

function StaffFormInner({ member }: { member?: StaffMember }) {
  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        name: values.name,
        jobTitle: values.jobTitle,
        phone: values.phone,
        accessLevel: (values.accessLevel || "reception") as UserRole,
        status: (values.status || "active") as ActiveStatus,
        joinedAt: values.joinedAt || null,
      };
      return member ? staffApi.update(member.id, body) : staffApi.create(body);
    },
    {
      invalidate: "staff",
      onSuccess: () => toast.success(member ? "اطلاعات پرسنل به‌روزرسانی شد." : "پرسنل جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره اطلاعات پرسنل ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={member ? "ویرایش پرسنل" : "افزودن پرسنل"}
      description={member ? "اطلاعات پرسنل را به‌روزرسانی کنید." : "اطلاعات پرسنل جدید را وارد کنید."}
      breadcrumb={[
        { label: "پرسنل", href: "/staff" },
        { label: member ? member.name : "پرسنل جدید" },
      ]}
      cancelHref={member ? `/staff/${member.id}` : "/staff"}
      submitLabel={member ? "ذخیره تغییرات" : "ثبت پرسنل"}
      fields={FIELDS}
      initial={
        member
          ? {
              name: member.name,
              jobTitle: member.jobTitle,
              phone: member.phone,
              accessLevel: member.accessLevel,
              joinedAt: member.joinedAt ?? "",
              status: member.status,
            }
          : { accessLevel: "reception", status: "active" }
      }
      onSubmit={async (values) => Boolean(await mutation.run(values))}
    />
  );
}
