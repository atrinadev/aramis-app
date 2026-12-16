"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader, Switch } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { useSession } from "@/lib/providers/session-provider";
import { useTheme, type ThemeMode } from "@/lib/providers/theme-provider";
import { roleLabel } from "@/lib/auth/types";
import { can } from "@/lib/rbac";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast-store";

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: IconName }[] = [
  { value: "light", label: "روشن", icon: "sun" },
  { value: "dark", label: "تیره", icon: "moon" },
  { value: "system", label: "سیستم", icon: "monitor" },
];

const BACKUPS = [
  { key: "patients", label: "مراجعان" },
  { key: "specialists", label: "متخصصین و رزومه‌ها" },
  { key: "staff", label: "پرسنل" },
  { key: "admins", label: "مدیران" },
  { key: "articles", label: "مقالات" },
  { key: "workshops", label: "کارگاه‌ها" },
];

/** Account, appearance, notification and data-safety settings. */
export function SettingsView() {
  const router = useRouter();
  const { session, signOut } = useSession();
  const { mode, setMode } = useTheme();
  const manageClinic = session ? can(session.role, "clinic.manage") : false;
  const [notifications, setNotifications] = useState({
    appointments: true,
    payments: true,
    weekly: false,
  });

  const sendResetCode = () => {
    toast.success(
      "کد تأیید ارسال شد.",
      session ? `کد به شماره ${session.user.phone} پیامک شد.` : undefined,
    );
  };

  return (
    <>
      <PageHeader
        title={session?.role === "patient" ? "پروفایل و تنظیمات" : "تنظیمات"}
        description={
          session?.role === "patient"
            ? "اطلاعات حساب، ظاهر پنل و ترجیحات اعلان‌های خود را مدیریت کنید."
            : "حساب کاربری، ظاهر پنل و ترجیحات اعلان‌ها را مدیریت کنید."
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="حساب کاربری"
            description="اطلاعات حساب فعال شما در این کلینیک"
            icon="user"
          />
          <div className="flex flex-col gap-4 px-5 pb-5">
            <div className="flex items-center gap-3 rounded-lg border border-line bg-field/50 p-4">
              <Avatar name={session?.user.name ?? "کاربر"} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-fg">
                  {session?.user.name ?? "کاربر"}
                </p>
                <p dir="auto" className="mt-0.5 text-[12px] text-mute tabular">
                  {session?.user.phone ?? "—"}
                </p>
              </div>
              <div className="ms-auto flex flex-col items-end gap-1.5">
                <Badge tone="brand">{session ? roleLabel(session.role) : "—"}</Badge>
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
              <Button variant="outline" size="sm" icon="lock" onClick={sendResetCode}>
                ارسال کد تأیید
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div>
                <p className="text-[13px] font-medium text-fg">خروج از حساب</p>
                <p className="mt-0.5 text-[11.5px] text-mute">
                  برای ورود مجدد باید شماره و رمز را وارد کنید.
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                icon="logout"
                onClick={() => {
                  signOut();
                  router.replace("/login");
                }}
              >
                خروج
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="ظاهر پنل"
            description="حالت نمایش را بر اساس محیط کار خود انتخاب کنید."
            icon="sun"
          />
          <div className="flex flex-col gap-4 px-5 pb-5">
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((option) => {
                const active = mode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMode(option.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border p-4 text-[12px] font-medium transition",
                      active
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-line bg-card text-fg2 hover:border-line-strong hover:bg-field",
                    )}
                  >
                    <Icon name={option.icon} size={20} />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="اعلان‌ها"
          description="انتخاب کنید درباره چه رویدادهایی به شما اطلاع داده شود."
          icon="bell"
        />
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2 xl:grid-cols-3">
          <Switch
            checked={notifications.appointments}
            onChange={(checked) =>
              setNotifications((current) => ({ ...current, appointments: checked }))
            }
            label="اعلان نوبت‌های امروز"
            description="وقتی نوبت جدیدی ثبت یا لغو می‌شود اطلاع بده."
          />
          <Switch
            checked={notifications.payments}
            onChange={(checked) =>
              setNotifications((current) => ({ ...current, payments: checked }))
            }
            label="اعلان پرداخت‌ها"
            description="پرداخت‌های ثبت‌شده و فاکتورهای تسویه‌نشده."
          />
          <Switch
            checked={notifications.weekly}
            onChange={(checked) => setNotifications((current) => ({ ...current, weekly: checked }))}
            label="خلاصه هفتگی"
            description="گزارش کوتاه عملکرد کلینیک در پایان هفته."
          />
        </div>
      </Card>

      {manageClinic && (
        <Card>
          <CardHeader
            title="پشتیبان‌گیری و بازیابی"
            description="از داده‌های هر بخش نسخه پشتیبان بگیرید یا نسخه قبلی را بازگردانی کنید."
            icon="upload"
          />
          <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
            {BACKUPS.map((backup) => (
              <div
                key={backup.key}
                className="flex flex-col gap-3 rounded-lg border border-line bg-field/40 p-4"
              >
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-semibold text-fg">{backup.label}</p>
                  <Badge tone="neutral">JSON</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    icon="download"
                    onClick={() => toast.success(`بکاپ ${backup.label} ایجاد شد.`)}
                  >
                    ایجاد بکاپ
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="upload"
                    onClick={() => toast.success(`بازگردانی ${backup.label} انجام شد.`)}
                  >
                    بازگردانی
                  </Button>
                </div>
                <p className="text-[11px] text-mute">این عملیات در نسخه نمایشی شبیه‌سازی می‌شود.</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
