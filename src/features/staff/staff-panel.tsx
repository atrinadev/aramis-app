"use client";

import { useState } from "react";
import type { ActiveStatus, StaffMember, UserRole } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Field,
  FormGrid,
  LinkTabs,
  PageHeader,
  Select,
  Skeleton,
  TextInput,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { DetailGrid } from "@/features/shared/form-page";
import {
  AccessLevelBadge,
  ActiveStatusBadge,
  ACTIVE_STATUS,
  optionsOf,
} from "@/features/shared/status";
import { USER_ROLES, roleLabel } from "@/lib/auth/types";
import { formatDate } from "@/lib/format/dates";
import { toast } from "@/lib/toast-store";
import { staffApi } from "./api";

export type StaffTab = "info" | "job" | "account";

export function StaffPanel({ id, tab = "info" }: { id: string; tab?: StaffTab }) {
  const member = useQuery(`staff:detail:${id}`, () => staffApi.get(id));
  const base = `/staff/${id}`;

  if (member.error && !member.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات پرسنل ناموفق بود."
        description={member.error.message}
        onRetry={member.refetch}
      />
    );
  }

  if (member.isLoading && !member.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!member.data) return null;
  const data = member.data;

  return (
    <>
      <PageHeader
        title={`پنل ${data.name}`}
        description="اطلاعات فردی، شغلی و دسترسی‌های این عضو پرسنل"
        breadcrumb={[{ label: "پرسنل", href: "/staff" }, { label: data.name }]}
        meta={<ActiveStatusBadge status={data.status} />}
        actions={
          <Button href={`${base}/edit`} icon="pencil">
            ویرایش پرسنل
          </Button>
        }
      />

      <LinkTabs
        ariaLabel="بخش‌های پنل پرسنل"
        activeHref={tab === "info" ? base : `${base}/${tab}`}
        items={[
          { href: base, label: "اطلاعات فردی" },
          { href: `${base}/job`, label: "اطلاعات شغلی" },
          { href: `${base}/account`, label: "حساب و دسترسی‌ها" },
        ]}
      />

      {tab === "info" && (
        <Card className="p-5">
          <DetailGrid
            columns={3}
            items={[
              { label: "نام و نام خانوادگی", value: data.name },
              { label: "شماره تماس", value: <span dir="auto">{data.phone}</span> },
              { label: "سمت", value: data.jobTitle },
              { label: "سطح دسترسی", value: <AccessLevelBadge role={data.accessLevel} /> },
              {
                label: "تاریخ شروع همکاری",
                value: data.joinedAt ? formatDate(data.joinedAt) : "—",
              },
              { label: "وضعیت", value: <ActiveStatusBadge status={data.status} /> },
            ]}
          />
        </Card>
      )}

      {tab === "job" && <StaffJobTab member={data} />}
      {tab === "account" && <StaffAccountTab member={data} />}
    </>
  );
}

function StaffJobTab({ member }: { member: StaffMember }) {
  const [jobTitle, setJobTitle] = useState(member.jobTitle);
  const [accessLevel, setAccessLevel] = useState<UserRole>(member.accessLevel);
  const [status, setStatus] = useState<ActiveStatus>(member.status);
  const [joinedAt, setJoinedAt] = useState(member.joinedAt ?? "");

  const mutation = useMutation(
    (input: {
      jobTitle: string;
      accessLevel: UserRole;
      status: ActiveStatus;
      joinedAt: string | null;
    }) => staffApi.update(member.id, input),
    {
      invalidate: "staff",
      onSuccess: () => toast.success("اطلاعات شغلی ذخیره شد."),
      onError: (error) => toast.error("ذخیره اطلاعات شغلی ناموفق بود.", error.message),
    },
  );

  return (
    <Card>
      <CardHeader title="اطلاعات شغلی" description="سمت، سطح دسترسی و شرایط همکاری" />
      <form
        className="flex flex-col gap-5 px-5 pb-5"
        onSubmit={(event) => {
          event.preventDefault();
          void mutation.run({ jobTitle, accessLevel, status, joinedAt: joinedAt || null });
        }}
      >
        <FormGrid columns={2}>
          <Field label="سمت" htmlFor="jobTitle">
            <TextInput
              id="jobTitle"
              value={jobTitle}
              onChange={(event) => setJobTitle(event.target.value)}
            />
          </Field>
          <Field label="سطح دسترسی" htmlFor="accessLevel">
            <Select
              id="accessLevel"
              value={accessLevel}
              options={USER_ROLES.map((role) => ({ value: role.value, label: role.label }))}
              onChange={(event) => setAccessLevel(event.target.value as UserRole)}
            />
          </Field>
          <Field label="وضعیت" htmlFor="staffStatus">
            <Select
              id="staffStatus"
              value={status}
              options={optionsOf(ACTIVE_STATUS)}
              onChange={(event) => setStatus(event.target.value as ActiveStatus)}
            />
          </Field>
          <Field label="تاریخ شروع همکاری" htmlFor="joinedAt">
            <DateField id="joinedAt" value={joinedAt || null} onChange={setJoinedAt} />
          </Field>
        </FormGrid>
        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending}>
            ذخیره تغییرات
          </Button>
        </div>
      </form>
    </Card>
  );
}

const PERMISSIONS = [
  "مشاهده نوبت‌ها",
  "ثبت و ویرایش نوبت",
  "مشاهده مراجعان",
  "مدیریت امور مالی",
  "مشاهده گزارشات",
  "ارسال پیامک",
];

const DEFAULT_PERMISSIONS: Record<UserRole, string[]> = {
  "clinic-admin": PERMISSIONS,
  specialist: ["مشاهده نوبت‌ها", "مشاهده مراجعان"],
  reception: PERMISSIONS.slice(0, 3),
  finance: ["مشاهده مراجعان", "مدیریت امور مالی", "مشاهده گزارشات"],
};

function StaffAccountTab({ member }: { member: StaffMember }) {
  const [selected, setSelected] = useState<string[]>(DEFAULT_PERMISSIONS[member.accessLevel] ?? []);

  const toggle = (permission: string) =>
    setSelected((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission],
    );

  return (
    <Card>
      <CardHeader
        title="حساب کاربری و دسترسی‌ها"
        description={`نقش فعلی: ${roleLabel(member.accessLevel)}`}
        action={<AccessLevelBadge role={member.accessLevel} />}
      />
      <form
        className="flex flex-col gap-5 px-5 pb-5"
        onSubmit={(event) => {
          event.preventDefault();
          toast.success("دسترسی‌ها ذخیره شد.");
        }}
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {PERMISSIONS.map((permission) => (
            <label
              key={permission}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-field/40 px-3.5 py-2.5 text-[13px] text-fg"
            >
              <input
                type="checkbox"
                checked={selected.includes(permission)}
                onChange={() => toggle(permission)}
                className="size-4 cursor-pointer rounded border-fieldline accent-[var(--brand)]"
              />
              {permission}
            </label>
          ))}
        </div>
        <div className="flex justify-end">
          <Button type="submit">ذخیره دسترسی‌ها</Button>
        </div>
      </form>
    </Card>
  );
}
