"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { Icon, type IconName } from "@/components/icons";
import { IconButton } from "@/components/ui";
import { useTheme } from "@/lib/providers/theme-provider";
import { cn } from "@/lib/cn";

const FEATURES: { icon: IconName; title: string; description: string }[] = [
  {
    icon: "calendar",
    title: "نوبت‌دهی یکپارچه",
    description: "تقویم متخصصان، اتاق‌ها و پرداخت‌ها در یک صفحه.",
  },
  {
    icon: "users",
    title: "پرونده کامل مراجع",
    description: "سابقه جلسات، برنامه درمان و وضعیت مالی کنار هم.",
  },
  {
    icon: "chart",
    title: "تصمیم با داده",
    description: "گزارش درآمد، عملکرد متخصصان و روند ماهانه.",
  },
];

/** Split-screen frame shared by the login and clinic/role selection steps. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { resolved, toggle } = useTheme();

  return (
    <div className="relative flex min-h-screen bg-page">
      <main className="flex min-h-screen w-full flex-col lg:w-1/2">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <div className="lg:invisible">
            <Logo />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="hidden text-[11.5px] text-mute sm:inline">نسخه نمایشی</span>
            <IconButton
              icon={resolved === "dark" ? "sun" : "moon"}
              label={resolved === "dark" ? "حالت روشن" : "حالت تیره"}
              onClick={toggle}
              size="sm"
            />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>

        <p className="px-5 pb-6 text-center text-[11px] text-soft sm:px-8">
          © ۱۴۰۵ آرامیس — سامانه هوشمند مدیریت کلینیک
        </p>
      </main>

      <aside className="relative hidden w-1/2 overflow-hidden bg-[linear-gradient(160deg,var(--brand-strong)_0%,#1c2a7a_55%,#0d1330_100%)] text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -start-24 -top-24 size-[420px] rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -end-20 size-[460px] rounded-full bg-[#8b9fff]/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.16)_1px,transparent_0)] [background-size:28px_28px] opacity-40" />

        <div className="relative flex flex-1 flex-col justify-between p-10 xl:p-14">
          <Logo inverse />

          <div className="flex max-w-[520px] flex-col gap-6">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11.5px] font-medium text-white/85 backdrop-blur">
              <span className="size-1.5 rounded-full bg-[#7ff0b5]" />
              آماده اتصال به API واقعی
            </span>
            <h2 className="text-[34px] font-bold leading-[1.35] tracking-tight xl:text-[40px]">
              مدیریت کلینیک،
              <br />
              بدون آشفتگی.
            </h2>
            <p className="max-w-[440px] text-[14px] leading-7 text-white/70">
              آرامیس نوبت‌ها، پرونده درمانی و امور مالی کلینیک را به هم وصل می‌کند تا تیم شما روی
              مراجع تمرکز کند، نه روی کاغذبازی.
            </p>

            <ul className="mt-2 flex flex-col gap-3">
              {FEATURES.map((feature) => (
                <li key={feature.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                    <Icon name={feature.icon} size={17} />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[13.5px] font-semibold">{feature.title}</span>
                    <span className="text-[12px] leading-5 text-white/60">
                      {feature.description}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-white/10 pt-6">
            <Stat value="۱٬۲۰۰+" label="جلسه ثبت‌شده" />
            <Stat value="۹۸٪" label="رضایت مراجعان" />
            <Stat value="۲۴/۷" label="دسترسی به پرونده‌ها" />
          </div>
        </div>
      </aside>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className={cn("text-[20px] font-bold leading-7")}>{value}</span>
      <span className="text-[11px] text-white/55">{label}</span>
    </div>
  );
}
