"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/lib/auth/types";
import { AUTH_ROLES, CLINICS } from "@/lib/auth/types";
import { ROLE_HOME } from "@/lib/rbac";
import { useSession } from "@/lib/providers/session-provider";
import { Alert, Avatar, Badge, Button } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { cn } from "@/lib/cn";
import { AuthShell } from "@/features/auth/auth-shell";

const ROLE_META: Record<Role, { icon: IconName; description: string }> = {
  "clinic-admin": { icon: "shield", description: "دسترسی کامل به همه بخش‌ها، افراد و گزارش‌ها" },
  specialist: { icon: "steth", description: "نوبت‌ها، مراجعان، برنامه درمان و ارزیابی‌های خودم" },
  patient: { icon: "user", description: "مشاهده نوبت‌ها، برنامه درمان و صورتحساب‌های من" },
  reception: { icon: "calendar", description: "نوبت‌دهی، پذیرش، اتاق‌ها و پنل پیامک" },
  finance: { icon: "wallet", description: "اسناد مالی، فاکتورها و گزارش‌ها" },
};

export default function ChooseRolePage() {
  const router = useRouter();
  const { ready, pendingUser, session, enter, isSigningIn, error } = useSession();
  const [clinicId, setClinicId] = useState(CLINICS[0].id);
  const [role, setRole] = useState<Role>("clinic-admin");

  useEffect(() => {
    if (!ready) return;
    if (session) router.replace(ROLE_HOME[session.role]);
    else if (!pendingUser) router.replace("/login");
  }, [ready, session, pendingUser, router]);

  const submit = async () => {
    const ok = await enter(clinicId, role);
    if (ok) router.push(ROLE_HOME[role]);
  };

  return (
    <AuthShell>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 rounded-xl border border-line bg-card p-4 shadow-xs">
          <Avatar name={pendingUser?.name ?? "کاربر"} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-bold text-fg">
              {pendingUser?.name ?? "کاربر"}
            </p>
            <p dir="auto" className="mt-0.5 text-[11.5px] text-mute tabular">
              {pendingUser?.phone ?? "—"}
            </p>
          </div>
          <Badge tone="success" dot>
            احراز هویت شد
          </Badge>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-[24px] font-bold leading-8 text-fg">انتخاب کلینیک و نقش</h1>
          <p className="text-[13px] leading-6 text-mute">
            شما در چند مجموعه فعالیت دارید. مجموعه و نقشی که می‌خواهید با آن وارد شوید را انتخاب
            کنید.
          </p>
        </div>

        <section className="flex flex-col gap-3">
          <p className="text-[12px] font-semibold text-fg2">کلینیک</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CLINICS.map((clinic) => {
              const active = clinicId === clinic.id;
              return (
                <button
                  key={clinic.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setClinicId(clinic.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 text-start transition",
                    active
                      ? "border-brand bg-brand-soft shadow-xs"
                      : "border-line bg-card hover:border-line-strong hover:bg-field/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      active ? "bg-brand text-brand-fg" : "bg-sec text-fg2",
                    )}
                  >
                    <Icon name="building" size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-fg">
                      {clinic.name}
                    </span>
                    <span className="block text-[11px] text-mute">کلینیک فعال</span>
                  </span>
                  {active && <Icon name="checkCircle" size={18} className="text-brand" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <p className="text-[12px] font-semibold text-fg2">نقش کاربری</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {AUTH_ROLES.map((option) => {
              const active = role === option.value;
              const meta = ROLE_META[option.value];
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRole(option.value)}
                  className={cn(
                    "flex flex-col gap-1.5 rounded-xl border p-3.5 text-start transition",
                    active
                      ? "border-brand bg-brand-soft shadow-xs"
                      : "border-line bg-card hover:border-line-strong hover:bg-field/60",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg",
                        active ? "bg-brand text-brand-fg" : "bg-sec text-fg2",
                      )}
                    >
                      <Icon name={meta.icon} size={16} />
                    </span>
                    {active && <Icon name="checkCircle" size={17} className="text-brand" />}
                  </span>
                  <span className="text-[13px] font-semibold text-fg">{option.label}</span>
                  <span className="text-[11px] leading-5 text-mute">{meta.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <Alert tone="danger" title="ورود انجام نشد">
            {error}
          </Alert>
        )}

        <div className="flex flex-col gap-3">
          <Button
            type="button"
            size="lg"
            fullWidth
            loading={isSigningIn}
            onClick={() => void submit()}
            iconEnd="left"
          >
            ورود به {CLINICS.find((clinic) => clinic.id === clinicId)?.name}
          </Button>
          <Link
            href="/login"
            className="text-center text-[12px] font-medium text-mute transition hover:text-fg"
          >
            بازگشت به صفحه ورود
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
