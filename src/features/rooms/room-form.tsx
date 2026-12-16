"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import type { Room, RoomStatus } from "@/lib/api/types";
import { EntityForm, type FormField } from "@/features/shared/entity-form";
import { FormSkeleton } from "@/features/shared/form-page";
import { ROOM_STATUS, optionsOf } from "@/features/shared/status";
import { toLatinDigits } from "@/lib/format/numbers";
import { toast } from "@/lib/toast-store";
import { roomsApi } from "./api";

const USAGE_OPTIONS = ["مشاوره فردی", "مشاوره خانواده", "جلسه گروهی", "ارزیابی"];

const FIELDS: FormField[] = [
  { key: "name", label: "نام اتاق", required: true, placeholder: "مثلاً اتاق آرامش" },
  { key: "capacity", label: "ظرفیت", type: "number", placeholder: "۲" },
  { key: "usage", label: "نوع کاربری", type: "select", options: USAGE_OPTIONS },
  { key: "status", label: "وضعیت", type: "select", options: optionsOf(ROOM_STATUS) },
];

export function RoomForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(`rooms:detail:${editId}`, () => roomsApi.get(editId as string), {
    enabled: editing,
  });

  if (editing && detail.isLoading) return <FormSkeleton label="بارگذاری اطلاعات اتاق" />;
  if (editing && detail.error) return <FormSkeleton label="دریافت اطلاعات اتاق ناموفق بود" error />;

  return <RoomFormInner room={detail.data} />;
}

function RoomFormInner({ room }: { room?: Room }) {
  const mutation = useMutation(
    (values: Record<string, string>) => {
      const body = {
        name: values.name,
        capacity: Number(toLatinDigits(values.capacity)) || 2,
        usage: values.usage || USAGE_OPTIONS[0],
        status: (values.status || "free") as RoomStatus,
      };
      return room ? roomsApi.update(room.id, body) : roomsApi.create(body);
    },
    {
      invalidate: ["rooms", "dashboard:summary"],
      onSuccess: () => toast.success(room ? "اطلاعات اتاق به‌روزرسانی شد." : "اتاق جدید ثبت شد."),
      onError: (error) => toast.error("ذخیره اطلاعات اتاق ناموفق بود.", error.message),
    },
  );

  return (
    <EntityForm
      title={room ? "ویرایش اتاق" : "افزودن اتاق"}
      description={
        room ? "مشخصات اتاق را به‌روزرسانی کنید." : "یک اتاق جدید برای کلینیک تعریف کنید."
      }
      breadcrumb={[{ label: "اتاق‌ها", href: "/rooms" }, { label: room ? room.name : "اتاق جدید" }]}
      cancelHref="/rooms"
      submitLabel={room ? "ذخیره تغییرات" : "ثبت اتاق"}
      fields={FIELDS}
      initial={
        room
          ? {
              name: room.name,
              capacity: String(room.capacity),
              usage: room.usage,
              status: room.status,
            }
          : { status: "free", usage: USAGE_OPTIONS[0] }
      }
      onSubmit={async (values) => {
        const result = await mutation.run(values);
        return Boolean(result);
      }}
    />
  );
}
