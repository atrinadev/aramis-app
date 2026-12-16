"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  PageHeader,
  Skeleton,
} from "@/components/ui";
import { DetailGrid } from "@/features/shared/form-page";
import { formatDate } from "@/lib/format/dates";
import { roleLabel } from "@/lib/auth/types";
import { toast } from "@/lib/toast-store";
import { patientsApi } from "@/features/patients/api";

/** The patient's own identity card and account details. */
export function PortalProfile() {
  const { session } = useSession();
  const patientId = session?.patientId;
  const patient = useQuery(
    `portal:profile:${patientId}`,
    () => patientsApi.get(patientId as string),
    {
      enabled: Boolean(patientId),
    },
  );

  if (patient.error && !patient.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات پروفایل ناموفق بود."
        description={patient.error.message}
        onRetry={patient.refetch}
      />
    );
  }

  if (patient.isLoading && !patient.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const data = patient.data;
  if (!data) return null;

  return (
    <>
      <PageHeader
        title="پروفایل من"
        description="اطلاعات ثبت‌شده پرونده شما در کلینیک. برای ویرایش با پذیرش تماس بگیرید."
      />

      <Card>
        <CardHeader title="حساب کاربری" description="هویت فعال شما در کلینیک" icon="user" />
        <div className="flex flex-col gap-4 px-5 pb-5">
          <div className="flex items-center gap-3 rounded-lg border border-line bg-field/50 p-4">
            <Avatar name={data.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-fg">{data.name}</p>
              <p dir="auto" className="mt-0.5 text-[12px] text-mute tabular">
                {data.phone}
              </p>
            </div>
            <div className="ms-auto flex flex-col items-end gap-1.5">
              <Badge tone="brand">{session ? roleLabel(session.role) : "مراجع"}</Badge>
              <span className="text-[11px] text-mute">{session?.clinic.name}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div>
              <p className="text-[13px] font-medium text-fg">تغییر رمز عبور</p>
              <p className="mt-0.5 text-[11.5px] text-mute">
                برای تغییر رمز، ابتدا کد تأیید دریافت کنید.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              icon="lock"
              onClick={() =>
                toast.success(
                  "کد تأیید ارسال شد.",
                  session ? `کد به شماره ${session.user.phone} پیامک شد.` : undefined,
                )
              }
            >
              ارسال کد تأیید
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <DetailGrid
          columns={3}
          items={[
            { label: "نام و نام خانوادگی", value: data.name },
            { label: "شماره تماس", value: <span dir="auto">{data.phone}</span> },
            { label: "تاریخ تولد", value: data.birthDate ? formatDate(data.birthDate) : "—" },
            { label: "جنسیت", value: data.gender === "female" ? "زن" : "مرد" },
            { label: "شغل", value: data.job || "—" },
            { label: "آدرس", value: data.address || "—" },
            { label: "تاریخ تشکیل پرونده", value: formatDate(data.createdAt) },
          ]}
        />
      </Card>
    </>
  );
}
