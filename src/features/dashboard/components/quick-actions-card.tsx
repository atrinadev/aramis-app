"use client";

import { useRouter } from "next/navigation";
import { Card, CardHeader } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { useSession } from "@/lib/providers/session-provider";
import { cn } from "@/lib/cn";

interface QuickAction {
  label: string;
  hint: string;
  icon: IconName;
  href: string;
  tone: string;
}

const MANAGER_ACTIONS: QuickAction[] = [
  {
    label: "افزودن مراجع",
    hint: "ثبت پرونده جدید",
    icon: "userPlus",
    href: "/patients/new",
    tone: "bg-brand-soft text-brand",
  },
  {
    label: "ثبت نوبت",
    hint: "زمان‌بندی جلسه",
    icon: "calendarPlus",
    href: "/appointments/new",
    tone: "bg-ok-soft text-ok",
  },
  {
    label: "ثبت تراکنش",
    hint: "دریافت یا هزینه",
    icon: "receipt",
    href: "/financial-docs/new",
    tone: "bg-[var(--tint)] text-[var(--chart-4)]",
  },
  {
    label: "ثبت ارزیابی",
    hint: "آزمون و مصاحبه",
    icon: "clipboard",
    href: "/assessments/new",
    tone: "bg-warn-soft text-warn",
  },
];

const RECEPTION_ACTIONS: QuickAction[] = [
  {
    label: "ثبت نوبت",
    hint: "زمان‌بندی جلسه",
    icon: "calendarPlus",
    href: "/appointments/new",
    tone: "bg-ok-soft text-ok",
  },
  {
    label: "افزودن مراجع",
    hint: "ثبت پرونده جدید",
    icon: "userPlus",
    href: "/patients/new",
    tone: "bg-brand-soft text-brand",
  },
  {
    label: "پنل پیامک",
    hint: "ارسال و پیام‌های خودکار",
    icon: "message",
    href: "/sms",
    tone: "bg-[var(--tint)] text-[var(--chart-4)]",
  },
  {
    label: "اتاق‌ها",
    hint: "وضعیت اتاق‌های کلینیک",
    icon: "door",
    href: "/rooms",
    tone: "bg-warn-soft text-warn",
  },
];

const FINANCE_ACTIONS: QuickAction[] = [
  {
    label: "ثبت تراکنش",
    hint: "دریافت یا هزینه",
    icon: "receipt",
    href: "/financial-docs/new",
    tone: "bg-brand-soft text-brand",
  },
  {
    label: "صدور فاکتور",
    hint: "فاکتور جدید مراجع",
    icon: "fileplus",
    href: "/invoices/new",
    tone: "bg-ok-soft text-ok",
  },
  {
    label: "اسناد مالی",
    hint: "دفتر دریافت و پرداخت",
    icon: "wallet",
    href: "/financial-docs",
    tone: "bg-[var(--tint)] text-[var(--chart-4)]",
  },
  {
    label: "گزارشات مالی",
    hint: "تحلیل درآمد و مانده",
    icon: "chart",
    href: "/financial-reports",
    tone: "bg-warn-soft text-warn",
  },
];

/** High-frequency actions for the active staff role. */
export function QuickActionsCard() {
  const router = useRouter();
  const { session } = useSession();
  const actions =
    session?.role === "reception"
      ? RECEPTION_ACTIONS
      : session?.role === "finance"
        ? FINANCE_ACTIONS
        : MANAGER_ACTIONS;

  return (
    <Card className="min-w-0">
      <CardHeader
        dense
        title="دسترسی سریع"
        description="پرکاربردترین عملیات روزانه شما"
        icon="sparkles"
      />
      <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => (
          <button
            key={action.href}
            type="button"
            onClick={() => router.push(action.href)}
            className="group flex items-center gap-3 rounded-lg border border-line bg-field/40 p-3 text-start transition hover:border-brand/35 hover:bg-brand-soft/50"
          >
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg",
                action.tone,
              )}
            >
              <Icon name={action.icon} size={18} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-fg">{action.label}</span>
              <span className="truncate text-[11px] text-mute">{action.hint}</span>
            </span>
            <Icon
              name="left"
              size={15}
              className="ms-auto shrink-0 text-soft transition group-hover:text-brand"
            />
          </button>
        ))}
      </div>
    </Card>
  );
}
